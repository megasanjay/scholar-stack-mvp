/**
 * Revoke an agent token. Members can revoke their own, workspace owners and
 * admins anyone's. What the agent did stays in the activity log.
 */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  const role = await workspaceMinMemberPermission(event);

  const { tokenid, workspaceid } = event.context.params as {
    tokenid: string;
    workspaceid: string;
  };

  const where = {
    id: tokenid,
    workspaceId: workspaceid,
    ...(role === "member" ? { userId: user.id } : {}),
  };

  await prisma.$transaction(async (tx) => {
    const token = await tx.agentToken.findFirst({
      select: { name: true },
      where,
    });

    const { count } = await tx.agentToken.deleteMany({ where });

    if (!token || count === 0) {
      throw createError({
        statusCode: 404,
        statusMessage: "Agent token not found",
      });
    }

    await logActivity(tx, event, {
      action: "agentToken.revoke",
      summary: token.name,
      workspaceId: workspaceid,
    });
  });

  return { statusCode: 200, statusMessage: "Agent token revoked" };
});
