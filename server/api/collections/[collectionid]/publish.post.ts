import type { Prisma } from "#shared/generated/client";

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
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

  const datacite = dataciteConfig();

  // Run the whole publish in one transaction so a failure can't leave a
  // published version without a new draft after it
  await prisma.$transaction(
    async (tx) => {
      // Wait for edits that are being saved, and hold back new ones, so the
      // draft read below is exactly what gets published
      const openDraft = await tx.version.findFirst({
        select: { id: true },
        where: { collectionId, published: false },
      });

      if (openDraft) {
        await lockDraftVersion(tx, openDraft.id);
      }

      // After the lock, so no edit can get in between the check and publishing
      const validationResults = await validateCollectionDraftVersion(
        collectionId,
        tx,
      );

      if (!validationResults.valid) {
        throw createError({
          message: "Collection is not valid",
          statusCode: 422,
        });
      }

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

      // Read the option here, so it can't be out of date
      const options = await tx.collection.findUniqueOrThrow({
        select: { autoChangelog: true },
        where: { id: collectionId },
      });

      // Before the draft is claimed, while it still differs from the last
      // published version
      const { changelog } = draftChangelog(
        options,
        draftVersion,
        await collectionDraftChanges(collectionId, draftVersion, tx),
      );

      if (!isChangelogWritten(changelog)) {
        throw createError({
          message: "Write a changelog before publishing",
          statusCode: 422,
        });
      }

      const name = await collectionNextVersionName(collectionId, tx);

      // Also before the draft is claimed: it needs the draft's actions, and
      // the version published before this one
      const provenance = await draftProvenance(draftVersion, user.id, tx);

      const claimed = await tx.version.updateMany({
        data: {
          changelog,
          name,
          provenance: provenance as unknown as Prisma.InputJsonObject,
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

      if (datacite) {
        await queueDois(tx, datacite.prefix, collectionId, [draftVersion.id]);
      }

      /**
       * * Remove the resources and relations marked for deletion
       * * Clear the draft actions on the rest of them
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

      const keptRelations = {
        data: { action: null, originalRelationId: null },
        where: { versionId: draftVersion.id },
      };

      await tx.externalRelation.updateMany(keptRelations);
      await tx.internalRelation.updateMany(keptRelations);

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

      await logActivity(tx, event, {
        action: "collection.publish",
        collectionId,
        summary: name,
        versionId: draftVersion.id,
      });

      await logActivity(tx, event, {
        action: "collection.publishIn",
        summary: `${draftVersion.collectionTitle || "Untitled collection"}, ${name}`,
        workspaceId: workspaceid,
      });
    },
    { timeout: 30_000 },
  );

  await touchCollection(collectionId);

  // Not awaited: publishing has succeeded, whether or not DataCite can be
  // reached. server/plugins/doiSync.ts tries again if this fails
  event.waitUntil(
    syncCollectionDois(collectionId).catch((error) =>
      console.error("Couldn't sync DOIs with DataCite", error),
    ),
  );

  return {
    statusCode: 201,
    success: true,
  };
});
