/**
 * Who changed the workspace: its people, access, details and which collections
 * it holds. For owners and admins only, as it covers other people's access.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await workspaceMinAdminPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  return activityPage(event, { workspaceId: workspaceid });
});
