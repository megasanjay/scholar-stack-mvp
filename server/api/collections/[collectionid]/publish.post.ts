import calver from "calver";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await collectionMinAdminPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: {
      id: collectionId,
      workspaceId: workspaceid,
    },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  const validationResults = await validateCollectionDraftVersion(event);

  if (!validationResults.valid) {
    throw createError({
      message: "Collection is not valid",
      statusCode: 422,
    });
  }

  // Run the whole publish in one transaction so a failure can't leave a
  // published version without a new draft after it
  await prisma.$transaction(
    async (tx) => {
      const draftVersion = await tx.version.findFirst({
        include: {
          ExternalRelation: true,
          InternalRelation: true,
          Resource: true,
        },
        where: {
          collectionId,
          published: false,
        },
      });

      if (!draftVersion) {
        throw createError({
          message: "There is no draft version to publish",
          statusCode: 404,
        });
      }

      // get the last published version
      const lastPublishedVersion = await tx.version.findFirst({
        orderBy: {
          publishedOn: "desc",
        },
        where: {
          collectionId,
          published: true,
        },
      });

      /**
       * Claim the draft first. A concurrent publish of the same draft waits on
       * this row lock, then matches no rows and rolls back.
       */
      const claimed = await tx.version.updateMany({
        data: {
          name: `${calver.inc(
            "yyyy.ww.minor",
            lastPublishedVersion?.name || "",
            "calendar.minor",
          )}`,
          published: true,
          publishedOn: new Date(), // todo: update this as a utc datetime
        },
        where: {
          id: draftVersion.id,
          published: false,
        },
      });

      if (claimed.count !== 1) {
        throw createError({
          message: "This version is already being published",
          statusCode: 409,
        });
      }

      /**
       * * Remove the resources and relations marked for deletion
       * * Clear the draft actions on the rest of the resources
       */

      const resources = draftVersion.Resource;

      await tx.resource.deleteMany({
        where: {
          id: {
            in: resources
              .filter((resource) => resource.action === "delete")
              .map((resource) => resource.id),
          },
        },
      });

      await tx.resource.updateMany({
        data: {
          action: null,
          originalResourceId: null,
        },
        where: {
          id: {
            in: resources
              .filter((resource) =>
                ["update", "clone", "create"].includes(resource.action ?? ""),
              )
              .map((resource) => resource.id),
          },
        },
      });

      await tx.externalRelation.deleteMany({
        where: {
          id: {
            in: draftVersion.ExternalRelation.filter(
              (relation) => relation.action === "delete",
            ).map((relation) => relation.id),
          },
        },
      });

      await tx.internalRelation.deleteMany({
        where: {
          id: {
            in: draftVersion.InternalRelation.filter(
              (relation) => relation.action === "delete",
            ).map((relation) => relation.id),
          },
        },
      });

      const { statusCode } = await collectionNewVersion(
        collectionId,
        draftVersion.collectionTitle,
        draftVersion.collectionDescription,
        tx,
      );

      if (statusCode !== 201) {
        throw createError({
          message: "Failed to create collection version",
          statusCode: 500,
        });
      }
    },
    { timeout: 30_000 },
  );

  return {
    statusCode: 201,
    success: true,
  };
});
