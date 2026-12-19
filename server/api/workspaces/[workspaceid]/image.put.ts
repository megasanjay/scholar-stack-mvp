/** Upload the workspace's image, sent as the request's body */
export default defineEventHandler(async (event) => {
  await workspaceMinOwnerPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const image = await readImageUpload(event);

  return setWorkspaceImage(
    event,
    workspaceid,
    await storeImage("workspaces", image),
  );
});
