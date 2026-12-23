import { z } from "zod";

/**
 * Accept or decline a request to move a collection into this workspace.
 * The requester is notified either way.
 *
 * Only the owner of the source workspace can move a collection out, so a
 * request can't be accepted once its requester has stopped being the owner. It
 * is closed instead, and the new owner can ask again.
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
      fromWorkspace: { select: { title: true } },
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

  const closed = await prisma.$transaction(async (tx) => {
    if (action === "accept") {
      // Locked, so ownership can't change hands while the collection moves
      const owners = await tx.$queryRaw<
        { userId: string }[]
      >`SELECT "userId" FROM "WorkspaceMember" WHERE "workspaceId" = ${moveRequest.fromWorkspaceId} AND "userId" = ${moveRequest.requesterId} AND "role" = 'owner' FOR SHARE`;

      if (owners.length === 0) {
        const cancelled = await tx.collectionMoveRequest.updateMany({
          data: { respondedAt: new Date(), status: "cancelled" },
          where: { id: moveRequest.id, status: "pending" },
        });

        if (cancelled.count > 0) {
          await tx.notification.create({
            data: {
              title: "Move request closed",
              body: `Your request to move "${collectionTitle}" was closed because you no longer own ${moveRequest.fromWorkspace.title}. The collection stays where it was.`,
              type: "warning",
              url: `/collections/${moveRequest.collectionId}`,
              userId: moveRequest.requesterId,
            },
          });
        }

        // Returned, not thrown, because an error would undo the closing
        return true;
      }
    }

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

    return false;
  });

  if (closed) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "The requester no longer owns the collection's workspace, so the request was closed",
    });
  }

  return {
    message: action === "accept" ? "Collection moved" : "Move request declined",
    statusCode: 200,
  };
});
