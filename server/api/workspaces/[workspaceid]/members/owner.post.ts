import { z } from "zod";

/**
 * Hand a workspace over to one of its admins. The old owner stays on as an
 * admin.
 */
const bodySchema = z
  .object({
    userid: z.string().min(1),
  })
  .strict();

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  await workspaceMinOwnerPermission(event);

  const { userid } = await parseBody(event, bodySchema);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const workspace = await prisma.workspace.findUniqueOrThrow({
    select: { title: true, type: true },
    where: { id: workspaceid },
  });

  if (workspace.type === "personal") {
    throw createError({
      statusCode: 400,
      statusMessage: "You cannot transfer a personal workspace",
    });
  }

  if (userid === user.id) {
    throw createError({
      statusCode: 400,
      statusMessage: "You already own this workspace",
    });
  }

  await prisma.$transaction(async (tx) => {
    // Both updates check the current role, so two transfers at once, or one
    // alongside a role change, can't leave two owners or none
    const demoted = await tx.workspaceMember.updateMany({
      data: { role: "admin" },
      where: { role: "owner", userId: user.id, workspaceId: workspaceid },
    });

    if (demoted.count !== 1) {
      throw createError({
        statusCode: 409,
        statusMessage: "You no longer own this workspace",
      });
    }

    const promoted = await tx.workspaceMember.updateMany({
      data: { role: "owner" },
      where: { role: "admin", userId: userid, workspaceId: workspaceid },
    });

    if (promoted.count !== 1) {
      throw createError({
        statusCode: 400,
        statusMessage: "The new owner must be an admin of the workspace",
      });
    }

    await logActivity(tx, event, {
      action: "owner.transfer",
      subjectId: userid,
      workspaceId: workspaceid,
    });

    await tx.notification.create({
      data: {
        title: "You are now a workspace owner",
        body: `You have been made the owner of the ${workspace.title} workspace. You can now edit its details and choose its admins.`,
        type: "success",
        url: `/workspaces/${workspaceid}`,
        userId: userid,
      },
    });
  });

  return {
    statusCode: 200,
    statusMessage: "Ownership transferred",
  };
});
