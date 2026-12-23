/**
 * The workspaces and collections the signed-in user can jump to from the
 * command palette, which filters them itself. Resources are searched on the
 * server, in search/resources.get.ts.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const userId = session.user.id;

  const memberships = await prisma.workspaceMember.findMany({
    select: {
      workspace: {
        select: { id: true, title: true, imageUrl: true, type: true },
      },
    },
    where: { userId },
  });

  const collections = await searchableCollections(userId)
    .orderBy("Collection.updated", "desc")
    .execute();

  const workspaces = memberships
    .map(({ workspace }) => ({
      id: workspace.id,
      title:
        workspace.type === "personal"
          ? "My Personal Workspace"
          : workspace.title,
      imageUrl: workspace.imageUrl,
      type: workspace.type,
    }))
    .sort((a, b) => {
      if (a.type === b.type) return a.title.localeCompare(b.title);

      return a.type === "personal" ? -1 : 1;
    });

  return {
    collections: collections.map((collection) => ({
      id: collection.id,
      title: collection.collectionTitle || "Untitled collection",
      imageUrl: collection.imageUrl,
      workspaceId: collection.workspaceId,
    })),
    workspaces,
  };
});
