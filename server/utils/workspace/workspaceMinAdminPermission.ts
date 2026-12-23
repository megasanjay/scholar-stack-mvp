export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id as string;

  // Check if the workspace exists
  const workspaceid = await workspaceExists(event);

  // Check access table for the workspace
  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: {
      userId,
      workspaceId: workspaceid,
    },
  });

  // Check if the user is a member of the workspace
  if (!workspaceMember) {
    throw createError({
      message: "You don't have permission to do this",
      statusCode: 403,
    });
  }

  // Check if the user has at least admin permisison
  if (workspaceMember.role === "member") {
    throw createError({
      message: "You don't have permission to do this",
      statusCode: 403,
    });
  }

  return true;
});
