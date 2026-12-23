import type { Prisma } from "#shared/generated/client";

/**
 * Lock a collection until the transaction ends, so two requests to move it
 * can't both be created.
 * Throws a 409 if it has left `fromWorkspaceId` or already has a pending
 * request.
 */
export default async function lockCollectionForMove(
  tx: Prisma.TransactionClient,
  collectionId: number,
  fromWorkspaceId: string,
) {
  // NO KEY: rows that only refer to the collection can still be added
  const rows = await tx.$queryRaw<
    { id: number }[]
  >`SELECT "id" FROM "Collection" WHERE "id" = ${collectionId} AND "workspaceId" = ${fromWorkspaceId} FOR NO KEY UPDATE`;

  if (rows.length === 0) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "The collection is no longer in the workspace it was requested from",
    });
  }

  // Read after the lock, so a request that was just created is seen
  const pending = await tx.collectionMoveRequest.findFirst({
    select: { id: true },
    where: { collectionId, status: "pending" },
  });

  if (pending) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "This collection already has a pending move request. Cancel it before asking again.",
    });
  }
}
