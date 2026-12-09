/**
 * Check the collection exists and the user is a member of its workspace.
 * @returns The collection's id
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { collectionId, workspaceId } = await collectionContext(event);

  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: {
      userId: session.user.id,
      workspaceId,
    },
  });

  if (!workspaceMember) {
    throw createError({
      statusCode: 401,
      statusMessage: "Unauthorized",
    });
  }

  return collectionId;
});
