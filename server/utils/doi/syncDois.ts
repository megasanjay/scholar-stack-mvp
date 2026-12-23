import type { Prisma } from "#shared/generated/client";

// Longer than a request can take, so a lock only expires if its server died
const LOCK_MS = 2 * 60 * 1000;

const FIRST_RETRY_MS = 5 * 60 * 1000;
const MAX_RETRY_MS = 24 * 60 * 60 * 1000;

type Config = NonNullable<ReturnType<typeof dataciteConfig>>;

type PendingDoi = Prisma.DoiGetPayload<object>;

/**
 * Send one DOI's current metadata to DataCite.
 * @returns whether DataCite has it now
 */
const syncDoi = async (config: Config, pending: PendingDoi) => {
  const { doi } = pending;
  const now = new Date();

  // Claim it, so two servers don't send different versions of it at once
  const claimed = await prisma.doi.updateMany({
    data: { lockedUntil: new Date(now.getTime() + LOCK_MS) },
    where: {
      doi,
      nextAttemptAt: { lte: now },
      OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
      pendingSince: { not: null },
    },
  });

  if (claimed.count === 0) return false;

  try {
    // Read after claiming: a publish from here on sets a later pendingSince
    const { pendingSince } = await prisma.doi.findUniqueOrThrow({
      select: { pendingSince: true },
      where: { doi },
    });

    const collection = await loadPublishedCollection(
      pending.versionId === null
        ? `c${pending.collectionId}`
        : `v${pending.versionId}`,
      { includePendingDois: true },
    );

    const record =
      pending.versionId === null
        ? buildCollectionDataciteJson(collection)
        : buildDataciteJson(collection);

    await putDataciteDoi(config, doi, record);

    await prisma.$transaction([
      prisma.doi.update({
        data: {
          attempts: 0,
          lastError: "",
          lockedUntil: null,
          registeredOn: pending.registeredOn ?? new Date(),
        },
        where: { doi },
      }),
      // Stays pending if something was published in the meantime
      prisma.doi.updateMany({
        data: { pendingSince: null },
        where: { doi, pendingSince },
      }),
      prisma.doiUpdate.create({
        data: { doi, metadata: record as unknown as Prisma.InputJsonObject },
      }),
    ]);

    return true;
  } catch (error) {
    console.error(`Couldn't send ${doi} to DataCite`, error);

    const delay = Math.min(
      FIRST_RETRY_MS * 2 ** Math.min(pending.attempts, 10),
      MAX_RETRY_MS,
    );

    await prisma.doi.update({
      data: {
        attempts: { increment: 1 },
        lastError: String(error).slice(0, 1000),
        lockedUntil: null,
        nextAttemptAt: new Date(Date.now() + delay),
      },
      where: { doi },
    });

    return false;
  }
};

/**
 * Register and update the DOIs of a collection that are waiting for it. New
 * versions go first, then the collection, then versions that only gain a link
 * to a newer one. One that doesn't work doesn't stop the other versions, but the
 * collection waits until every new version is registered, so that its DOI never
 * lists one that isn't.
 */
export const syncCollectionDois = async (collectionId: number) => {
  const config = dataciteConfig();

  if (!config) return;

  const pending = await prisma.doi.findMany({
    orderBy: { versionId: "asc" },
    where: {
      collectionId,
      doi: { startsWith: `${config.prefix}/` },
      pendingSince: { not: null },
    },
  });

  const step = ({ registeredOn, versionId }: PendingDoi) => {
    if (versionId === null) return 1;

    return registeredOn ? 2 : 0;
  };

  let holdCollection = false;

  for (const doi of pending.sort((a, b) => step(a) - step(b))) {
    if (doi.versionId === null && holdCollection) continue;

    const synced = await syncDoi(config, doi);

    if (!synced && !doi.registeredOn) holdCollection = true;
  }
};

/** Send everything that is due, one request at a time */
export const syncDueDois = async () => {
  const config = dataciteConfig();

  if (!config) return;

  const now = new Date();

  const due = await prisma.doi.findMany({
    distinct: ["collectionId"],
    select: { collectionId: true },
    where: {
      doi: { startsWith: `${config.prefix}/` },
      nextAttemptAt: { lte: now },
      OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
      pendingSince: { not: null },
    },
  });

  for (const { collectionId } of due) {
    await syncCollectionDois(collectionId);
  }
};
