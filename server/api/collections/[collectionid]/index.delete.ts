/**
 * Delete a collection that has never been published
 */

export default defineEventHandler(async (event) => {
  await protectRoute(event);
  // First, so people outside the workspace get a 404 and not a 403
  await collectionExists(event);
  await workspaceMinOwnerPermission(event);

  const { user } = await requireUserSession(event);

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

  // Read these before the delete cascades the collection's access rows away
  const [recipients, collectionTitle, workspace] = await Promise.all([
    collectionTeamUserIds(collectionId, workspaceid, user.id),
    latestCollectionTitle(collectionId),
    prisma.workspace.findUniqueOrThrow({
      select: { title: true },
      where: { id: workspaceid },
    }),
  ]);

  await prisma.$transaction(async (tx) => {
    // Repeat the condition in the delete, so a publish that lands after the
    // check above still blocks it
    const { count } = await tx.collection.deleteMany({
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

    // In the workspace's log: the collection's own is deleted with it
    await logActivity(tx, event, {
      action: "collection.delete",
      summary: collectionTitle,
      workspaceId: workspaceid,
    });

    await tx.notification.createMany({
      data: recipients.map((userId) => ({
        title: "Collection deleted",
        body: `"${collectionTitle}" was deleted from the ${workspace.title} workspace.`,
        type: "warning",
        url: `/workspaces/${workspaceid}`,
        userId,
      })),
    });
  });

  await deleteStoredImage(collection.imageUrl);

  return {
    message: "Collection deleted",
    statusCode: 200,
  };
});
