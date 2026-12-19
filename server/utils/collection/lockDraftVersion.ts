import type { Prisma } from "#shared/generated/client";

/**
 * Lock a draft until the transaction ends, so checking for a duplicate and
 * adding to the draft can't interleave with another request doing the same.
 * Throws a 409 if it was published or discarded in the meantime.
 */
export default async function lockDraftVersion(
  tx: Prisma.TransactionClient,
  versionId: number,
) {
  const rows = await tx.$queryRaw<
    { id: number }[]
  >`SELECT "id" FROM "Version" WHERE "id" = ${versionId} AND NOT "published" FOR UPDATE`;

  if (rows.length === 0) {
    throw createError({
      statusCode: 409,
      statusMessage: "The draft was just published or discarded. Try again.",
    });
  }
}
