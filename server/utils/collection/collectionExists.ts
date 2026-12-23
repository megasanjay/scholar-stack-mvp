/**
 * Check the collection exists and the user is a member of its workspace. For an
 * agent, also that its token covers the collection.
 * @returns The collection's id
 */
export default defineEventHandler(async (event) => {
  const { agent, userId } = await requireUserOrAgent(event);

  const { collectionId, workspaceId } = await collectionContext(event);

  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: {
      userId,
      workspaceId,
    },
  });

  if (!workspaceMember) {
    throw createError({
      statusCode: 403,
      statusMessage: "You don't have permission to do this",
    });
  }

  // A collection that moved to another workspace is out of the token's reach
  if (
    agent &&
    (agent.workspaceId !== workspaceId ||
      !(agent.allCollections || agent.collectionIds.includes(collectionId)))
  ) {
    throw createError({
      statusCode: 403,
      statusMessage: "This agent token does not cover this collection",
    });
  }

  return collectionId;
});
