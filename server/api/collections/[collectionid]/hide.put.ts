export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  await collectionMinViewerPermission(event);

  /**
   * TODO: It maybe that the hide has to be done on the workspace level.
   * We shall revisit this later
   */

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: {
      userId,
      workspaceId: workspaceid,
    },
  });

  if (!workspaceMember) {
    throw createError({
      message: "The user is not a member of the workspace",
      statusCode: 400,
    });
  }

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  // Members without a collection role get a viewer row to hold the flag
  await prisma.collectionAccess.upsert({
    create: { collectionId, hidden: true, role: "viewer", userId },
    update: { hidden: true },
    where: {
      userId_collectionId: {
        collectionId,
        userId,
      },
    },
  });

  return {
    message: "Collection hidden",
    statusCode: 200,
  };
});
