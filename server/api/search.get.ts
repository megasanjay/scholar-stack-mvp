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
      workspace: {
        select: { id: true, title: true, imageUrl: true, type: true },
      },
    },
    where: { userId },
  });

  // Same rule as collectionMinViewerPermission: only members of a workspace
  // can see its collections. A collection role alone grants nothing.
  const collections = await kysely()
    .selectFrom("Collection")
    .innerJoin("WorkspaceMember", (join) =>
      join
        .onRef("WorkspaceMember.workspaceId", "=", "Collection.workspaceId")
        .on("WorkspaceMember.userId", "=", userId),
    )
    // Latest version of each collection
    .leftJoinLateral(
      (eb) =>
        eb
          .selectFrom("Version")
          .whereRef("Version.collectionId", "=", "Collection.id")
          .orderBy("Version.created", "desc")
          .limit(1)
          .select(["Version.id", "Version.collectionTitle"])
          .as("latest"),
      (join) => join.onTrue(),
    )
    // Collections the user hid from their dashboard stay out of search too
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
    .orderBy("Collection.updated", "desc")
    .select([
      "Collection.id",
      "Collection.imageUrl",
      "Collection.workspaceId",
      "latest.id as versionId",
      "latest.collectionTitle",
    ])
    .execute();

  const resources = await prisma.resource.findMany({
    select: { id: true, title: true, identifier: true, versionId: true },
    where: {
      // Resources staged for deletion in the draft are on their way out.
      // `not` alone would also drop those without an action
      OR: [{ action: null }, { action: { not: "delete" } }],
      versionId: { in: collections.flatMap((c) => c.versionId ?? []) },
    },
  });

  const resourcesByVersion = Map.groupBy(
    resources,
    ({ versionId }) => versionId,
  );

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
    resources: collections.flatMap((collection) =>
      (resourcesByVersion.get(collection.versionId ?? 0) ?? []).map(
        (resource) => ({
          id: resource.id,
          title: resource.title || "Untitled resource",
          collectionId: collection.id,
          collectionTitle: collection.collectionTitle || "Untitled collection",
          identifier: resource.identifier,
        }),
      ),
    ),
    workspaces,
  };
});
