/**
 * What an agent token can be used for. The first call an agent makes: it lists
 * the collections the token covers.
 */
export default defineEventHandler(async (event) => {
  const { agent, userId } = await requireUserOrAgent(event);

  if (!agent) {
    throw createError({
      statusCode: 400,
      statusMessage: "Send an agent token to use this endpoint",
    });
  }

  // Throws a 403 when the token's owner has left the workspace
  const { permission } = await workspacePermission(agent.workspaceId, userId);

  const [collections, workspace] = await Promise.all([
    agentCollections(agent.workspaceId, userId, permission),
    prisma.workspace.findUniqueOrThrow({
      select: { id: true, title: true },
      where: { id: agent.workspaceId },
    }),
  ]);

  return {
    name: agent.name,
    collections: collections.filter(
      ({ id }) => agent.allCollections || agent.collectionIds.includes(id),
    ),
    expires: agent.expires,
    workspace,
  };
});
