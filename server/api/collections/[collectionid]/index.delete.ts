/**
 * Delete a collection that has never been published
 */

export default defineEventHandler(async (event) => {
  await protectRoute(event);
  await workspaceMinOwnerPermission(event);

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

  // Published versions may have DOIs pointing at them, so they must stay
  // resolvable. Only never-published collections can be deleted.
  const publishedVersion = await prisma.version.findFirst({
    select: { id: true },
    where: { collectionId, published: true },
  });

  if (publishedVersion) {
    throw createError({
      message:
        "Published collections cannot be deleted. You can hide the collection instead.",
      statusCode: 400,
    });
  }

  // Repeat the condition in the delete, so a publish that lands after the
  // check above still blocks it
  const { count } = await prisma.collection.deleteMany({
    where: {
      id: collectionId,
      Version: { none: { published: true } },
      workspaceId: workspaceid,
    },
  });

  if (count === 0) {
    throw createError({
      message:
        "Published collections cannot be deleted. You can hide the collection instead.",
      statusCode: 400,
    });
  }

  return {
    message: "Collection deleted",
    statusCode: 200,
  };
});
