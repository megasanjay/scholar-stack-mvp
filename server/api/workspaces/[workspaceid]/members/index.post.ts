import { z } from "zod";

// Everyone gets an invite to accept, with the same response and the same pending
// entry whether or not they have an account. So this can't be used to check
// which emails are registered, and nobody joins a workspace without agreeing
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

  // The workspace's admins can already see its members, so this reveals nothing
  const isMember = await prisma.workspaceMember.findFirst({
    where: { user: { emailAddress: user }, workspaceId: workspaceid },
  });

  if (isMember) {
    throw createError({
      message: "The user is already a member",
      statusCode: 400,
    });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.invite.create({
        data: {
          emailAddress: user,
          workspaceId: workspaceid,
        },
      });

      // Without the address: it would outlive the invitation
      await logActivity(tx, event, {
        action: "invite.create",
        workspaceId: workspaceid,
      });
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw createError({
        message: "The user is already invited",
        statusCode: 400,
      });
    }

    throw error;
  }

  // Not awaited: the extra time would show that the email has an account
  event.waitUntil(
    notifyInvitedUser(user, workspaceid).catch((error) =>
      console.error("Could not notify an invited user:", error),
    ),
  );

  return INVITED_RESPONSE;
});

async function notifyInvitedUser(emailAddress: string, workspaceId: string) {
  const [invitedUser, workspace] = await Promise.all([
    prisma.user.findUnique({
      select: { id: true },
      where: { emailAddress },
    }),
    prisma.workspace.findUnique({
      select: { title: true },
      where: { id: workspaceId },
    }),
  ]);

  if (!invitedUser || !workspace) return;

  await prisma.notification.create({
    data: {
      title: "Workspace invitation",
      body: `You have been invited to join the ${workspace.title} workspace. Accept or decline it on your dashboard.`,
      type: "info",
      url: "/dashboard",
      userId: invitedUser.id,
    },
  });
}
