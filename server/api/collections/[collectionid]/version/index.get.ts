export default defineEventHandler(async (event) => {
  await requireUserSession(event);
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

  // get the latest version of the collection
  const latestVersion = await prisma.version.findFirst({
    orderBy: { created: "desc" },
    where: { collectionId },
  });

  return {
    version: latestVersion
      ? {
          id: latestVersion.id,
          name: latestVersion.name,
          changelog: latestVersion.changelog,
          created: latestVersion.created,
          published: latestVersion.published,
          publishedOn: latestVersion.publishedOn,
          updated: latestVersion.updated,
        }
      : null,
  };
});
