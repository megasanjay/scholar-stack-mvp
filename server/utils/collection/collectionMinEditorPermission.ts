export default defineEventHandler(async (event) => {
  const { userId } = await requireUserOrAgent(event);

  // Check if the collection exists in the workspace
  const collectionId = await collectionExists(event);

  const { workspaceId: workspaceid } = await collectionContext(event);

  // workspace admins also have collection admin permission by default
  const { permission } = await workspacePermission(workspaceid, userId);

  if (permission === "admin" || permission === "owner") {
    return true;
  }

  // Check access table for the workspace
  const collectionAccess = await prisma.collectionAccess.findFirst({
    where: {
      collectionId,
      userId,
    },
  });

  if (!collectionAccess) {
    throw createError({
      statusCode: 403,
      statusMessage: "You don't have permission to do this",
    });
  }

  // Check if the user has at least admin permisison
  if (
    collectionAccess?.role !== "admin" &&
    collectionAccess?.role !== "editor"
  ) {
    throw createError({
      statusCode: 403,
      statusMessage: "You don't have permission to do this",
    });
  }

  return true;
});
