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
      message: "You cannot make changes to the owner of the workspace",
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

  if (!workspaceAdmin) {
    throw createError({
      message: "The user is not an admin of the workspace",
      statusCode: 400,
    });
  }

  const workspace = await prisma.workspace.findUniqueOrThrow({
    select: { title: true },
    where: { id: workspaceid },
  });

  await prisma.$transaction(async (tx) => {
    // Check the role again: demoting someone who was just made the owner would
    // leave the workspace without one
    const demoted = await tx.workspaceMember.updateMany({
      data: { role: "member" },
      where: { role: "admin", userId: userid, workspaceId: workspaceid },
    });

    if (demoted.count !== 1) {
      throw createError({
        message: "This member's role just changed. Reload and try again",
        statusCode: 409,
      });
    }

    await logActivity(tx, event, {
      action: "workspaceAdmin.remove",
      subjectId: userid,
      workspaceId: workspaceid,
    });

    await tx.notification.create({
      data: {
        title: "Workspace admin access removed",
        body: `You are no longer an admin of the ${workspace.title} workspace. You are still a member.`,
        type: "warning",
        url: `/workspaces/${workspaceid}`,
        userId: userid,
      },
    });
  });

  return {
    message: "Admin permission removed from the user",
    statusCode: 200,
  };
});
