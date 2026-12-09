/**
 * Everything the signed-in user can jump to from the command palette:
 * their workspaces, the collections they can view and the resources in each
 * collection's latest version. Filtering happens on the client.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const userId = session.user.id;

  const memberships = await prisma.workspaceMember.findMany({
    select: {
      workspace: { select: { id: true, title: true, type: true } },
    },
    where: { userId },
  });

  const workspaceIds = memberships.map((m) => m.workspace.id);

  // Same rule as collectionMinViewerPermission: workspace members see every
  // collection in the workspace, others need a role on the collection itself
  const collections = await prisma.collection.findMany({
    orderBy: { updated: "desc" },
    select: {
      id: true,
      CollectionAccess: {
        select: { hidden: true },
        where: { userId },
      },
      Version: {
        orderBy: { created: "desc" },
        select: {
          collectionTitle: true,
          Resource: {
            select: {
              id: true,
              action: true,
              identifier: true,
              title: true,
            },
          },
        },
        take: 1,
      },
      workspaceId: true,
    },
    where: {
      OR: [
        { workspaceId: { in: workspaceIds } },
        {
          CollectionAccess: {
            some: { role: { in: ["admin", "editor", "viewer"] }, userId },
          },
        },
      ],
    },
  });

  // Collections the user hid from their dashboard stay out of search too
  const visibleCollections = collections.filter(
    (collection) => !collection.CollectionAccess[0]?.hidden,
  );

  const workspaces = memberships
    .map(({ workspace }) => ({
      id: workspace.id,
      title:
        workspace.type === "personal"
          ? "My Personal Workspace"
          : workspace.title,
      type: workspace.type,
    }))
    .sort((a, b) => {
      if (a.type === b.type) return a.title.localeCompare(b.title);

      return a.type === "personal" ? -1 : 1;
    });

  return {
    collections: visibleCollections.map((collection) => ({
      id: collection.id,
      title: collection.Version[0]?.collectionTitle || "Untitled collection",
      workspaceId: collection.workspaceId,
    })),
    resources: visibleCollections.flatMap((collection) =>
      (collection.Version[0]?.Resource ?? [])
        // Resources staged for deletion in the draft are on their way out
        .filter((resource) => resource.action !== "delete")
        .map((resource) => ({
          id: resource.id,
          collectionId: collection.id,
          collectionTitle:
            collection.Version[0]?.collectionTitle || "Untitled collection",
          identifier: resource.identifier,
          title: resource.title || "Untitled resource",
        })),
    ),
    workspaces,
  };
});
