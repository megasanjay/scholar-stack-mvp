import { z } from "zod";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);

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

  await workspaceMinOwnerPermission(event);

  const { userid } = parsedBody.data;

  const { workspaceid } = event.context.params as { workspaceid: string };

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
      message: "You cannot remove members from a personal workspace",
      statusCode: 400,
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
      message: "You cannot make the owner a admin of the workspace",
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

  // Check if the user is a workspace admin
  const workspaceAdmin = await prisma.workspaceMember.findFirst({
    where: {
      role: "admin",
      userId: userid,
      workspaceId: workspaceid,
    },
  });

  if (workspaceAdmin) {
    throw createError({
      message: "User is already an admin of the workspace",
      statusCode: 400,
    });
  }

  const workspace = await prisma.workspace.findUniqueOrThrow({
    select: { title: true },
    where: { id: workspaceid },
  });

  await prisma.$transaction(async (tx) => {
    // Check the role again, as it may have changed since it was read
    const promoted = await tx.workspaceMember.updateMany({
      data: { role: "admin" },
      where: { role: "member", userId: userid, workspaceId: workspaceid },
    });

    if (promoted.count !== 1) {
      throw createError({
        message: "This member's role just changed. Reload and try again",
        statusCode: 409,
      });
    }

    await logActivity(tx, event, {
      action: "workspaceAdmin.add",
      subjectId: userid,
      workspaceId: workspaceid,
    });

    await tx.notification.create({
      data: {
        title: "You are now a workspace admin",
        body: `You have been made an admin of the ${workspace.title} workspace. You can now manage its members and all of its collections.`,
        type: "success",
        url: `/workspaces/${workspaceid}`,
        userId: userid,
      },
    });
  });

  return {
    message: "User is now an admin of the workspace",
    statusCode: 200,
  };
});
