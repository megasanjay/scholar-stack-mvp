// Imports are spelled out because scripts/queue-dois.ts uses this too
import type { Prisma } from "../../../shared/generated/client";
import { buildCollectionDoi, buildVersionDoi } from "../../../shared/utils/doi";

/**
 * Ask for DOIs for published versions, and for new metadata on the DOIs that
 * mention them: the collection's, and those of the versions next to them.
 * Only writes to the database; syncCollectionDois does the rest.
 * @param tx - The transaction that publishes, so neither happens alone
 */
export const queueDois = async (
  tx: Prisma.TransactionClient,
  prefix: string,
  collectionId: number,
  versionIds: number[],
) => {
  const published = await tx.version.findMany({
    orderBy: { created: "asc" },
    select: { id: true },
    where: { collectionId, published: true },
  });

  const wanted = new Set(versionIds);
  const requested = published.filter(({ id }) => wanted.has(id));

  if (requested.length === 0) return;

  const neighbors = published.filter(
    (_, index) =>
      wanted.has(published[index - 1]?.id ?? 0) ||
      wanted.has(published[index + 1]?.id ?? 0),
  );

  const collectionDoi = buildCollectionDoi(prefix, collectionId);

  await tx.doi.createMany({
    data: [
      { collectionId, doi: collectionDoi },
      ...requested.map(({ id }) => ({
        collectionId,
        doi: buildVersionDoi(prefix, id),
        versionId: id,
      })),
    ],
    skipDuplicates: true,
  });

  const now = new Date();

  // A neighbor without a DOI has no row, so it stays without one
  await tx.doi.updateMany({
    data: { attempts: 0, nextAttemptAt: now, pendingSince: now },
    where: {
      doi: {
        in: [
          collectionDoi,
          ...[...requested, ...neighbors].map(({ id }) =>
            buildVersionDoi(prefix, id),
          ),
        ],
      },
    },
  });
};
