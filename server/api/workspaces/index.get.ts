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
      "Workspace.imageUrl",
      "Workspace.type",
      "Workspace.created",
      "Workspace.updated",
      "WorkspaceMember.role",
    ])
    .select((eb) => [
      // Collections visible to this user (not hidden by them)
      eb
        .selectFrom("Collection")
        .whereRef("Collection.workspaceId", "=", "Workspace.id")
        .where(({ exists, not, selectFrom }) =>
          not(
            exists(
              selectFrom("CollectionAccess")
                .select("CollectionAccess.collectionId")
                .whereRef("CollectionAccess.collectionId", "=", "Collection.id")
                .where("CollectionAccess.userId", "=", userId)
                .where("CollectionAccess.hidden", "=", true),
            ),
          ),
        )
        .select((sub) => sub.fn.countAll<string>().as("count"))
        .as("collectionCount"),
      eb
        .selectFrom("WorkspaceMember as Member")
        .whereRef("Member.workspaceId", "=", "Workspace.id")
        .select((sub) => sub.fn.countAll<string>().as("count"))
        .as("memberCount"),
    ])
    .execute();

  if (workspaces && workspaces.length > 0) {
    // Postgres returns COUNT as bigint, which arrives as a string
    const foundWorkspaces = workspaces.map((workspace) => ({
      ...workspace,
      collectionCount: Number(workspace.collectionCount ?? 0),
      memberCount: Number(workspace.memberCount ?? 0),
    }));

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
