// Require the caller to be a member (any role) of the workspace in the route.
// Throws 404 if the workspace does not exist and 403 if the caller is not a member.
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id as string;

  // Check if the workspace exists
  const workspaceId = await workspaceExists(event);

  // Throws 403 if the user is not a member of the workspace
  const { permission } = await workspacePermission(workspaceId, userId);

  return permission;
});
