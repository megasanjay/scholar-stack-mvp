import { z } from "zod";

// Same response whether or not the email has an account, so this route can't
// be used to check which emails are registered
const INVITED_RESPONSE = {
  message: "Invitation sent",
  statusCode: 200,
};

export default defineEventHandler(async (event) => {
  await protectRoute(event);

  const bodySchema = z
    .object({
      user: emailSchema,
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

  await workspaceMinAdminPermission(event);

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
      message: "You cannot invite members to a personal workspace",
      statusCode: 400,
    });
  }

  const { user } = parsedBody.data;

  // check if the user exists as username or email
  const userExists = await prisma.user.findFirst({
    where: {
      emailAddress: user,
    },
  });

  if (!userExists) {
    // check if the user is already invited
    const isInvited = await prisma.invite.findFirst({
      where: {
        emailAddress: user,
        workspaceId: workspaceid,
      },
    });

    if (isInvited) {
      throw createError({
        message: "The user is already invited",
        statusCode: 400,
      });
    }

    // Create an invite for the user
    await prisma.invite.create({
      data: {
        emailAddress: user,
        workspaceId: workspaceid,
      },
    });

    return INVITED_RESPONSE;
  }

  // check if the user is already a member
  const isMember = await prisma.workspaceMember.findFirst({
    where: {
      userId: userExists.id,
      workspaceId: workspaceid,
    },
  });

  if (isMember) {
    throw createError({
      message: "The user is already a member",
      statusCode: 400,
    });
  }

  const workspace = await prisma.workspace.findUniqueOrThrow({
    select: { title: true },
    where: { id: workspaceid },
  });

  // Create a new member and let them know
  await prisma.$transaction(async (tx) => {
    // Start from no collection roles, even if rows were left over from an
    // earlier membership
    await tx.collectionAccess.deleteMany({
      where: {
        Collection: { workspaceId: workspaceid },
        userId: userExists.id,
      },
    });

    await tx.workspaceMember.create({
      data: {
        role: "member",
        userId: userExists.id,
        workspaceId: workspaceid,
      },
    });

    await tx.notification.create({
      data: {
        title: "Added to a workspace",
        body: `You have been added to the ${workspace.title} workspace.`,
        type: "info",
        url: `/workspaces/${workspaceid}`,
        userId: userExists.id,
      },
    });
  });

  return INVITED_RESPONSE;
});
