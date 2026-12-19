import { z } from "zod";

/**
 * Accept or decline a request to move a collection into this workspace.
 * The requester is notified either way.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  await workspaceMinAdminPermission(event);

  const { requestid, workspaceid } = event.context.params as {
    requestid: string;
    workspaceid: string;
  };

  const body = await readValidatedBody(event, (b) =>
    z
      .object({ action: z.enum(["accept", "decline"]) })
      .strict()
      .safeParse(b),
  );

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid request body",
    });
  }

  const { action } = body.data;

  const moveRequest = await prisma.collectionMoveRequest.findFirst({
    select: {
      id: true,
      collectionId: true,
      fromWorkspaceId: true,
      requesterId: true,
      toWorkspace: { select: { title: true } },
    },
    where: { id: requestid, status: "pending", toWorkspaceId: workspaceid },
  });

  if (!moveRequest) {
    throw createError({
      statusCode: 404,
      statusMessage: "Move request not found or already decided",
    });
  }

  // A request that no longer fits (the collection moved some other way) is
  // closed rather than left pending forever
  const collection = await prisma.collection.findUnique({
    select: { workspaceId: true },
    where: { id: moveRequest.collectionId },
  });

  if (
    action === "accept" &&
    collection?.workspaceId !== moveRequest.fromWorkspaceId
  ) {
    await prisma.collectionMoveRequest.updateMany({
      data: { respondedAt: new Date(), status: "cancelled" },
      where: { id: moveRequest.id, status: "pending" },
    });

    throw createError({
      statusCode: 409,
      statusMessage:
        "The collection has moved since this request was made, so the request was closed",
    });
  }

  const collectionTitle = await latestCollectionTitle(moveRequest.collectionId);

  await prisma.$transaction(async (tx) => {
    // Claim the request first, so two admins answering at once can't both act
    const claimed = await tx.collectionMoveRequest.updateMany({
      data: {
        respondedAt: new Date(),
        respondedById: userId,
        status: action === "accept" ? "accepted" : "declined",
      },
      where: { id: moveRequest.id, status: "pending" },
    });

    if (claimed.count === 0) {
      throw createError({
        statusCode: 409,
        statusMessage: "This move request has already been decided",
      });
    }

    if (action === "accept") {
      await moveCollectionToWorkspace(
        tx,
        moveRequest.collectionId,
        moveRequest.fromWorkspaceId,
        workspaceid,
      );

      await logCollectionMove(
        tx,
        event,
        moveRequest.collectionId,
        moveRequest.fromWorkspaceId,
        workspaceid,
      );
    } else {
      await logActivity(tx, event, {
        action: "move.decline",
        collectionId: moveRequest.collectionId,
      });
    }

    await tx.notification.create({
      data:
        action === "accept"
          ? {
              title: "Move request accepted",
              body: `"${collectionTitle}" has moved into ${moveRequest.toWorkspace.title}.`,
              type: "success",
              url: `/collections/${moveRequest.collectionId}`,
              userId: moveRequest.requesterId,
            }
          : {
              title: "Move request declined",
              body: `${moveRequest.toWorkspace.title} declined your request to move "${collectionTitle}". The collection stays where it was.`,
              type: "warning",
              url: `/collections/${moveRequest.collectionId}/settings`,
              userId: moveRequest.requesterId,
            },
    });
  });

  return {
    message: action === "accept" ? "Collection moved" : "Move request declined",
    statusCode: 200,
  };
});
