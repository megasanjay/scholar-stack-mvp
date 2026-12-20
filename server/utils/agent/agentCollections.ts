import type { WorkspaceRole } from "#shared/generated/client";

/**
 * Collections in a workspace that a user can edit, so the ones an agent acting
 * as them could. Same rules as collectionMinEditorPermission.
 */
export default async function agentCollections(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  let query = kysely()
    .selectFrom("Collection")
    .where("Collection.workspaceId", "=", workspaceId)
    .orderBy("Collection.updated", "desc")
    .select(["Collection.id", "Collection.updated"])
    // The title of its latest version
    .select((eb) =>
      eb
        .selectFrom("Version")
        .whereRef("Version.collectionId", "=", "Collection.id")
        .orderBy("Version.created", "desc")
        .limit(1)
        .select("Version.collectionTitle")
        .as("title"),
    );

  if (role === "member") {
    query = query.where(({ exists, selectFrom }) =>
      exists(
        selectFrom("CollectionAccess")
          .select("CollectionAccess.collectionId")
          .whereRef("CollectionAccess.collectionId", "=", "Collection.id")
          .where("CollectionAccess.userId", "=", userId)
          .where("CollectionAccess.role", "in", ["admin", "editor"]),
      ),
    );
  }

  const collections = await query.execute();

  return collections.map((collection) => ({
    ...collection,
    title: collection.title || "Untitled collection",
  }));
}
