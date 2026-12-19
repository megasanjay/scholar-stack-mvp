/**
 * The workspace's agent tokens, and the collections the caller could give a new
 * one. Owners and admins see everyone's tokens, members only their own.
 */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  const role = await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const [collections, tokens] = await Promise.all([
    agentCollections(workspaceid, user.id, role),
    prisma.agentToken.findMany({
      orderBy: { created: "desc" },
      select: {
        id: true,
        name: true,
        _count: { select: { AgentTokenCollection: true } },
        allCollections: true,
        created: true,
        expires: true,
        hint: true,
        lastUsed: true,
        user: { select: { id: true, familyName: true, givenName: true } },
      },
      where: {
        workspaceId: workspaceid,
        ...(role === "member" ? { userId: user.id } : {}),
      },
    }),
  ]);

  return {
    canUseAllCollections: role !== "member",
    collections: collections.map(({ id, title }) => ({ id, title })),
    tokens: tokens.map(({ _count, user: owner, ...token }) => ({
      ...token,
      collectionCount: _count.AgentTokenCollection,
      owner: {
        id: owner.id,
        name: [owner.givenName, owner.familyName].filter(Boolean).join(" "),
      },
    })),
  };
});
