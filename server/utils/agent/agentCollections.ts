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
  const collections = await prisma.collection.findMany({
    orderBy: { updated: "desc" },
    select: {
      id: true,
      private: true,
      updated: true,
      Version: {
        orderBy: { created: "desc" },
        select: { collectionTitle: true },
        take: 1,
      },
    },
    where: {
      workspaceId,
      ...(role === "member"
        ? {
            CollectionAccess: {
              some: { role: { in: ["admin", "editor"] }, userId },
            },
          }
        : {}),
    },
  });

  return collections.map(({ Version, ...collection }) => ({
    ...collection,
    title: Version[0]?.collectionTitle || "Untitled collection",
  }));
}
