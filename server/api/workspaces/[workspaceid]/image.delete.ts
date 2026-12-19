/** Go back to the workspace's generated image */
export default defineEventHandler(async (event) => {
  await workspaceMinOwnerPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  return setWorkspaceImage(event, workspaceid, "");
});
