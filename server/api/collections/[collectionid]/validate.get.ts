export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinViewerPermission(event);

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

  const validationResults = await validateCollectionDraftVersion(event);

  return {
    errors: validationResults.errors || [],
    nextVersion: await collectionNextVersionName(collectionId),
    statusCode: 200,
    valid: validationResults.valid || false,
  };
});
