export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  // Check if the collection exists in the workspace
  const collectionId = await collectionExists(event);

  const { workspaceId: workspaceid } = await collectionContext(event);

  // workspace admins also have collection admin permission by default
  const { permission } = await workspacePermission(workspaceid, userId);

  if (permission === "admin" || permission === "owner") {
    return {
      admin: true,
      type: "workspace",
    };
  }

  // Check access table for the workspace
  const collectionAccess = await prisma.collectionAccess.findFirst({
    where: {
      collectionId,
      userId,
    },
  });

  // Check if the user has at least admin permisison
  if (collectionAccess?.role !== "admin") {
    throw createError({
      message: "You don't have permission to do this",
      statusCode: 403,
    });
  }

  return {
    admin: true,
    type: "collection",
  };
});
