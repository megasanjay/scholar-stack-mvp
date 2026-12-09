export default defineEventHandler(async (event) => {
  await protectRoute(event);
  await collectionMinAdminPermission(event);

  const { collectionid, workspaceid } = event.context.params as {
    collectionid: string;
    workspaceid: string;
  };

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

      // remove all resources from the draft version
      await tx.resource.deleteMany({
        where: { versionId: draftVersion.id },
      });

      // delete the draft version
      await tx.version.delete({
        where: { id: draftVersion.id },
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
    message: "Draft version deleted",
    statusCode: 200,
  };
});
