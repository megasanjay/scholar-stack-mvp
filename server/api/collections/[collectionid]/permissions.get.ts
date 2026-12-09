export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  // Requires membership of the collection's workspace
  const collectionId = await collectionExists(event);

  const { workspaceId } = await collectionContext(event);

  // Workspace admins and owners have admin rights on every collection
  const { permission: workspaceRole } = await workspacePermission(
    workspaceId,
    userId,
  );

  // Collection pages have no workspace in their URL, so tell them which one
  // the collection is in and the user's role there
  const workspace = { workspaceId, workspacePermission: workspaceRole };

  if (workspaceRole === "admin" || workspaceRole === "owner") {
    return { permission: "admin", statusCode: 200, ...workspace };
  }

  const collectionAccess = await prisma.collectionAccess.findFirst({
    where: { collectionId, userId },
  });

  if (collectionAccess?.role === "admin") {
    return { permission: "admin", statusCode: 200, ...workspace };
  }

  if (collectionAccess?.role === "editor") {
    return { permission: "editor", statusCode: 200, ...workspace };
  }

  // Every workspace member can view the workspace's collections
  return { permission: "viewer", statusCode: 200, ...workspace };
});
