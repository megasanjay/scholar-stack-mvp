/**
 * Withdraw the collection's pending move request.
 * Any owner or admin of the collection's current workspace can withdraw it,
 * not just the person who asked.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  await workspaceMinAdminPermission(event);

  const { collectionId } = await collectionContext(event);

  const cancelled = await prisma.collectionMoveRequest.updateMany({
    data: {
      respondedAt: new Date(),
      respondedById: userId,
      status: "cancelled",
    },
    where: { collectionId, status: "pending" },
  });

  if (cancelled.count === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: "This collection has no pending move request",
    });
  }

  return {
    message: "Move request cancelled",
    statusCode: 200,
  };
});
