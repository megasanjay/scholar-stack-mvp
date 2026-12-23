import { z } from "zod";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const loggedInUserId = user.id as string;

  const bodySchema = z
    .object({
      userid: z.string().min(1),
    })
    .strict();

  const body = await readBody(event);

  // Check if the body is present
  if (!body) {
    throw createError({
      message: "Missing required fields",
      statusCode: 400,
    });
  }

  // Check if the body is valid
  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      message: "The provided parameters are invalid",
      statusCode: 400,
    });
  }

  const { userid } = parsedBody.data;

  const { workspaceid } = event.context.params as { workspaceid: string };

  if (userid === loggedInUserId) {
    // The user is trying to remove themselves from the workspace

    const workspaceOwner = await prisma.workspaceMember.findFirst({
      where: {
        role: "owner",
        userId: userid,
        workspaceId: workspaceid,
      },
    });

    if (workspaceOwner) {
      throw createError({
        statusCode: 400,
        statusMessage: "You cannot remove yourself from the workspace",
      });
    }
  } else {
    await workspaceMinAdminPermission(event);
  }

  /**
   * Check if the workspace is a personal workspace
   * If it is, throw an error
   */
  const personalWorkspace = await prisma.workspace.findFirst({
    where: {
      id: workspaceid,
      type: "personal",
    },
  });

  if (personalWorkspace) {
    throw createError({
      statusCode: 400,
      statusMessage: "You cannot remove members from a personal workspace",
    });
  }

  // Check if the user is a workspace owner
  const workspaceOwner = await prisma.workspaceMember.findFirst({
    where: {
      role: "owner",
      userId: userid,
      workspaceId: workspaceid,
    },
  });

  if (workspaceOwner) {
    throw createError({
      message: "You cannot remove the workspace owner",
      statusCode: 400,
    });
  }

  // Check if the user is a member of the workspace
  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: {
      userId: userid,
      workspaceId: workspaceid,
    },
  });

  if (!workspaceMember) {
    throw createError({
      message: "The user is not a member of the workspace",
      statusCode: 400,
    });
  }

  // Admins must be demoted to member before someone else can remove them.
  // Admins can still leave on their own.
  if (workspaceMember.role === "admin" && userid !== loggedInUserId) {
    throw createError({
      message: "Remove the admin role before removing this user",
      statusCode: 400,
    });
  }

  const workspace = await prisma.workspace.findUniqueOrThrow({
    select: { title: true },
    where: { id: workspaceid },
  });

  await prisma.$transaction(async (tx) => {
    // Only with the role checked above: someone who was just made the owner
    // must not be removed
    const removed = await tx.workspaceMember.deleteMany({
      where: {
        role: workspaceMember.role,
        userId: userid,
        workspaceId: workspaceid,
      },
    });

    if (removed.count !== 1) {
      throw createError({
        message: "This member's role just changed. Reload and try again",
        statusCode: 409,
      });
    }

    // Collection roles only mean something inside the workspace, so drop them
    // too. Left behind, they would surface the collections in search and come
    // back if the user is ever re-added.
    await tx.collectionAccess.deleteMany({
      where: {
        Collection: { workspaceId: workspaceid },
        userId: userid,
      },
    });

    await tx.hiddenCollection.deleteMany({
      where: {
        Collection: { workspaceId: workspaceid },
        userId: userid,
      },
    });

    // Their agents already stop working. Without this, the tokens would work
    // again if the user is ever re-added.
    await tx.agentToken.deleteMany({
      where: { userId: userid, workspaceId: workspaceid },
    });

    await logActivity(tx, event, {
      workspaceId: workspaceid,
      ...(userid === loggedInUserId
        ? { action: "member.leave" }
        : { action: "member.remove", subjectId: userid }),
    });

    // No need to tell users who left on their own
    if (userid !== loggedInUserId) {
      await tx.notification.create({
        data: {
          title: "Removed from a workspace",
          body: `You have been removed from the ${workspace.title} workspace.`,
          type: "warning",
          url: "/dashboard",
          userId: userid,
        },
      });
    }
  });

  return {
    message: "User removed from workspace",
    statusCode: 200,
  };
});
