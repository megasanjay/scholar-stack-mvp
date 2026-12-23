/**
 * The collections a user can find in the command palette, each with its latest
 * version. Same rule as collectionMinViewerPermission: only members of a
 * workspace can see its collections. A collection role alone grants nothing.
 */
export default function searchableCollections(userId: string) {
  return (
    kysely()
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
            selectFrom("HiddenCollection")
              .select("HiddenCollection.collectionId")
              .whereRef("HiddenCollection.collectionId", "=", "Collection.id")
              .where("HiddenCollection.userId", "=", userId),
          ),
        ),
      )
      .select([
        "Collection.id",
        "Collection.imageUrl",
        "Collection.updated",
        "Collection.workspaceId",
        "latest.id as versionId",
        "latest.collectionTitle",
      ])
  );
}
