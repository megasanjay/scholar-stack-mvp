import type { Prisma } from "#shared/generated/client";

/**
 * Move a collection into another workspace and bring its access list in line.
 *
 * Plain members of the target workspace keep their collection roles. Everyone
 * else's access row is dropped: either they aren't in the target workspace, or
 * they are its admins/owners and already have full access.
 *
 * Throws a 409 if the collection is no longer in `fromWorkspaceId`, so a stale
 * request can't move a collection that has since moved somewhere else.
 *
 * @param tx - The transaction client to run the move in
 */
export default async function moveCollectionToWorkspace(
  tx: Prisma.TransactionClient,
  collectionId: number,
  fromWorkspaceId: string,
  toWorkspaceId: string,
) {
  const moved = await tx.collection.updateMany({
    data: { workspaceId: toWorkspaceId },
    where: { id: collectionId, workspaceId: fromWorkspaceId },
  });

  if (moved.count === 0) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "The collection is no longer in the workspace it was requested from",
    });
  }

  const targetPlainMembers = await tx.workspaceMember.findMany({
    select: { userId: true },
    where: { role: "member", workspaceId: toWorkspaceId },
  });

  await tx.collectionAccess.deleteMany({
    where: {
      collectionId,
      userId: { notIn: targetPlainMembers.map((member) => member.userId) },
    },
  });

  // Someone in both workspaces keeps it hidden. Anyone else can no longer
  // see it, and shouldn't find it hidden if they join later.
  await tx.hiddenCollection.deleteMany({
    where: {
      collectionId,
      user: { WorkspaceMember: { none: { workspaceId: toWorkspaceId } } },
    },
  });
}
