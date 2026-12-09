/**
 * Check the workspace in the route exists. Collection routes don't carry a
 * workspace id, so for those it is the workspace the collection lives in.
 * @returns The workspace's id
 */
export default defineEventHandler(async (event) => {
  const { workspaceid } = (event.context.params || {}) as {
    workspaceid?: string;
  };

  if (!workspaceid) {
    const { workspaceId } = await collectionContext(event);

    return workspaceId;
  }

  // Check if the workspace exists
  const workspace = await prisma.workspace.findUnique({
    where: {
      id: workspaceid,
    },
  });

  if (!workspace) {
    throw createError({
      message: "Workspace not found",
      statusCode: 404,
    });
  }

  return workspaceid;
});
