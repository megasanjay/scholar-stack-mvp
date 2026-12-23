/**
 * Withdraw the collection's pending move request.
 * Only the owner of the collection's current workspace can, even if someone
 * else asked before the workspace changed hands.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  // First, so people outside the workspace get a 404 and not a 403
  await collectionExists(event);
  await workspaceMinOwnerPermission(event);

  const { collectionId } = await collectionContext(event);

  const noPendingRequest = createError({
    statusCode: 404,
    statusMessage: "This collection has no pending move request",
  });

  const pendingRequest = await prisma.collectionMoveRequest.findFirst({
    select: {
      id: true,
      fromWorkspace: { select: { title: true } },
      requesterId: true,
      toWorkspaceId: true,
    },
    where: { collectionId, status: "pending" },
  });

  if (!pendingRequest) {
    throw noPendingRequest;
  }

  const [approvers, collectionTitle] = await Promise.all([
    prisma.workspaceMember.findMany({
      select: { userId: true },
      where: {
        role: { in: ["owner", "admin"] },
        workspaceId: pendingRequest.toWorkspaceId,
      },
    }),
    latestCollectionTitle(collectionId),
  ]);

  await prisma.$transaction(async (tx) => {
    // Claim the request, so a decision that lands first wins
    const cancelled = await tx.collectionMoveRequest.updateMany({
      data: {
        respondedAt: new Date(),
        respondedById: userId,
        status: "cancelled",
      },
      where: { id: pendingRequest.id, status: "pending" },
    });

    if (cancelled.count === 0) {
      throw noPendingRequest;
    }

    await logActivity(tx, event, { action: "move.cancel", collectionId });

    // Tell the approvers it no longer needs a decision
    const notifications = approvers.map((approver) => ({
      title: "Move request withdrawn",
      body: `The request to move "${collectionTitle}" from ${pendingRequest.fromWorkspace.title} into your workspace was withdrawn.`,
      type: "info",
      url: `/workspaces/${pendingRequest.toWorkspaceId}/settings/move-requests`,
      userId: approver.userId,
    }));

    // Tell the requester if someone else withdrew it for them
    if (pendingRequest.requesterId !== userId) {
      notifications.push({
        title: "Move request withdrawn",
        body: `The owner of ${pendingRequest.fromWorkspace.title} withdrew your request to move "${collectionTitle}".`,
        type: "warning",
        url: `/collections/${collectionId}/settings`,
        userId: pendingRequest.requesterId,
      });
    }

    await tx.notification.createMany({ data: notifications });
  });

  return {
    message: "Move request cancelled",
    statusCode: 200,
  };
});
