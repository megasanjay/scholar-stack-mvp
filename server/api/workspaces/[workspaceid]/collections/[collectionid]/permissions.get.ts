export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  // Requires workspace membership and checks the collection is in the workspace
  const collectionId = await collectionExists(event);

  const { workspaceid } = event.context.params as {
    workspaceid: string;
  };

  // Workspace admins and owners have admin rights on every collection
  const { permission: workspaceRole } = await workspacePermission(
    workspaceid,
    userId,
  );

  if (workspaceRole === "admin" || workspaceRole === "owner") {
    return { permission: "admin", statusCode: 200 };
  }

  const collectionAccess = await prisma.collectionAccess.findFirst({
    where: { collectionId, userId },
  });

  if (collectionAccess?.role === "admin") {
    return { permission: "admin", statusCode: 200 };
  }

  if (collectionAccess?.role === "editor") {
    return { permission: "editor", statusCode: 200 };
  }

  // Every workspace member can view the workspace's collections
  return { permission: "viewer", statusCode: 200 };
});
