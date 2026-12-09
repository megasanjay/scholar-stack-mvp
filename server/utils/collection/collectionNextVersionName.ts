import calver from "calver";
import type { Prisma } from "#shared/generated/client";

/**
 * The name the collection's draft version will get when it is published,
 * based on the last published version.
 * @param collectionId - The id of the collection
 * @param tx - Pass the transaction client when called inside a transaction.
 */
export default async function collectionNextVersionName(
  collectionId: number,
  tx?: Prisma.TransactionClient,
) {
  const lastPublishedVersion = await (tx ?? prisma).version.findFirst({
    orderBy: { publishedOn: "desc" },
    where: { collectionId, published: true },
  });

  return calver.inc(
    "yyyy.ww.minor",
    lastPublishedVersion?.name || "",
    "calendar.minor",
  );
}
