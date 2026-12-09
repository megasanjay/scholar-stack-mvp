export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  // Get the user's workspaces
  const workspaces = await kysely()
    .selectFrom("WorkspaceMember")
    .innerJoin("Workspace", "Workspace.id", "WorkspaceMember.workspaceId")
    .where("WorkspaceMember.userId", "=", userId)
    // Explicit columns: both tables have `created` and `updated`
    .select([
      "Workspace.id",
      "Workspace.title",
      "Workspace.description",
      "Workspace.type",
      "Workspace.created",
      "Workspace.updated",
      "WorkspaceMember.role",
    ])
    .execute();

  if (workspaces && workspaces.length > 0) {
    const foundWorkspaces = workspaces.map((workspace) => workspace);

    // Move the personal workspace to the top
    const personalWorkspace = foundWorkspaces.find(
      (workspace) => workspace.type === "personal",
    );

    if (personalWorkspace) {
      const personalWorkspaceIndex = foundWorkspaces.indexOf(personalWorkspace);

      foundWorkspaces.splice(personalWorkspaceIndex, 1);
      foundWorkspaces.unshift(personalWorkspace);
    }

    return foundWorkspaces || [];
  }

  return [];
});
