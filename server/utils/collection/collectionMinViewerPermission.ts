export default defineEventHandler(async (event) => {
  const { userId } = await requireUserOrAgent(event);

  const { workspaceId: workspaceid } = await collectionContext(event);

  // Check if the collection exists in the workspace
  const collectionId = await collectionExists(event);

  // Having access to the workspace is enough to view the collection
  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: {
      userId,
      workspaceId: workspaceid,
    },
  });

  if (workspaceMember) {
    return true;
  }

  // Check access table for the workspace
  const collectionAccess = await prisma.collectionAccess.findFirst({
    where: {
      collectionId,
      userId,
    },
  });

  if (
    collectionAccess?.role !== "admin" &&
    collectionAccess?.role !== "editor"
  ) {
    throw createError({
      statusCode: 403,
      statusMessage: "You don't have permission to do this",
    });
  }
});
