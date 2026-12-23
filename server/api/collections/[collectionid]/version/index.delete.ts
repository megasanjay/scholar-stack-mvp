export default defineEventHandler(async (event) => {
  await protectRoute(event);
  await collectionMinAdminPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  // Delete the draft and create a fresh one in one transaction so a failure
  // can't leave the collection without a draft
  await prisma.$transaction(
    async (tx) => {
      const draftVersion = await tx.version.findFirst({
        where: {
          collectionId,
          published: false,
        },
      });

      if (!draftVersion) {
        throw createError({
          message: "Draft version not found",
          statusCode: 404,
        });
      }

      // It may have just been published, and must not be deleted then
      await lockDraftVersion(tx, draftVersion.id);

      // delete the draft version (its resources and relations cascade)
      await tx.version.delete({
        where: { id: draftVersion.id },
      });

      const publishedVersion = await tx.version.findFirst({
        orderBy: { created: "desc" },
        select: { collectionDescription: true, collectionTitle: true },
        where: { collectionId, published: true },
      });

      // A collection needs a title, so one that was never published keeps the
      // draft's title and description
      const { collectionDescription, collectionTitle } =
        publishedVersion ?? draftVersion;

      const { statusCode } = await collectionNewVersion(
        collectionId,
        collectionTitle,
        collectionDescription,
        tx,
        // Only used when nothing has been published to copy them from
        {
          subjectIdentifier: draftVersion.subjectIdentifier,
          subjectIdentifierType: draftVersion.subjectIdentifierType,
          type: draftVersion.type,
        },
      );

      if (statusCode !== 201) {
        throw createError({
          message: "Failed to create collection version",
          statusCode: 500,
        });
      }

      await logActivity(tx, event, {
        action: "collection.discard",
        collectionId,
      });
    },
    { timeout: 30_000 },
  );

  await touchCollection(collectionId);

  return {
    message: "Draft version deleted",
    statusCode: 200,
  };
});
