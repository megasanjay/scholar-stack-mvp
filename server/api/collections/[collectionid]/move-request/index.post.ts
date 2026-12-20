import { z } from "zod";

/**
 * Ask to move a collection into another workspace.
 *
 * Only the owner of the collection's current workspace can ask, as long as
 * they are a member (any role) of the destination workspace. Moving a
 * collection out takes it away from everyone else, like deleting it, so admins
 * can't. The destination's owners and admins get a notification and accept or
 * decline the request from the workspace's settings. If the requester already
 * is an owner or admin there, there is nobody else to ask, so the collection
 * moves right away.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  await workspaceMinOwnerPermission(event);

  const { collectionId, workspaceId: fromWorkspaceId } =
    await collectionContext(event);

  const bodySchema = z
    .object({
      workspaceId: z.string().min(1),
    })
    .strict();

  const parsedBody = bodySchema.safeParse(await readBody(event));

  if (!parsedBody.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "The provided parameters are invalid",
    });
  }

  const toWorkspaceId = parsedBody.data.workspaceId;

  if (toWorkspaceId === fromWorkspaceId) {
    throw createError({
      statusCode: 400,
      statusMessage: "The collection is already in this workspace",
    });
  }

  const targetMember = await prisma.workspaceMember.findFirst({
    where: { userId, workspaceId: toWorkspaceId },
  });

  if (!targetMember) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "You must be a member of the workspace you are moving the collection to",
    });
  }

  const pending = await prisma.collectionMoveRequest.findFirst({
    where: { collectionId, status: "pending" },
  });

  if (pending) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "This collection already has a pending move request. Cancel it before asking again.",
    });
  }

  // The requester can approve it themselves: move now, and keep the record
  if (targetMember.role !== "member") {
    await prisma.$transaction(async (tx) => {
      await moveCollectionToWorkspace(
        tx,
        collectionId,
        fromWorkspaceId,
        toWorkspaceId,
      );

      await tx.collectionMoveRequest.create({
        data: {
          collectionId,
          fromWorkspaceId,
          requesterId: userId,
          respondedAt: new Date(),
          respondedById: userId,
          status: "accepted",
          toWorkspaceId,
        },
      });

      await logCollectionMove(
        tx,
        event,
        collectionId,
        fromWorkspaceId,
        toWorkspaceId,
      );
    });

    return {
      message: "Collection moved",
      status: "moved",
      statusCode: 200,
      workspaceId: toWorkspaceId,
    };
  }

  const [requester, fromWorkspace, toWorkspace, approvers, collectionTitle] =
    await Promise.all([
      prisma.user.findUniqueOrThrow({
        select: { emailAddress: true, familyName: true, givenName: true },
        where: { id: userId },
      }),
      prisma.workspace.findUniqueOrThrow({
        select: { title: true },
        where: { id: fromWorkspaceId },
      }),
      prisma.workspace.findUniqueOrThrow({
        select: { title: true },
        where: { id: toWorkspaceId },
      }),
      prisma.workspaceMember.findMany({
        select: { userId: true },
        where: { role: { in: ["owner", "admin"] }, workspaceId: toWorkspaceId },
      }),
      latestCollectionTitle(collectionId),
    ]);

  const moveRequest = await prisma.$transaction(async (tx) => {
    const created = await tx.collectionMoveRequest.create({
      data: {
        collectionId,
        fromWorkspaceId,
        requesterId: userId,
        toWorkspaceId,
      },
    });

    await tx.notification.createMany({
      data: approvers.map((approver) => ({
        title: "Collection move request",
        body: `${userDisplayName(requester)} wants to move "${collectionTitle}" from ${fromWorkspace.title} into ${toWorkspace.title}. Review it in the workspace's move requests.`,
        type: "info",
        url: `/workspaces/${toWorkspaceId}/settings/move-requests`,
        userId: approver.userId,
      })),
    });

    await logActivity(tx, event, {
      action: "move.request",
      collectionId,
      summary: `To ${toWorkspace.title}`,
    });

    return created;
  });

  return {
    message: "Move request sent",
    moveRequestId: moveRequest.id,
    status: "requested",
    statusCode: 201,
    workspaceId: toWorkspaceId,
  };
});
