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
    console.log(parsedBody.error);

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
      personal: true,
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

  // Create a new member
  await prisma.workspaceMember.create({
    data: {
      admin: false,
      userId: userExists.id,
      workspaceId: workspaceid,
    },
  });

  return INVITED_RESPONSE;
});
