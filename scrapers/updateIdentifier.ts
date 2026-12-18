import type { Prisma, PrismaClient } from "../shared/generated/client";
import { normalizeIdentifier } from "../shared/utils/identifier";
import { RateLimitError } from "./getJson";
import { findScraper } from "./index";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// How long until an identifier is looked up again, by how the last try went
const RETRY_AFTER_MS = {
  failed: HOUR_MS,
  notFound: 7 * DAY_MS,
  ok: 7 * DAY_MS,
};

type Status = keyof typeof RETRY_AFTER_MS | "rateLimited";

/**
 * Look an identifier up and store its metadata and metrics, unless it isn't
 * due yet. A lookup that fails or finds nothing is recorded too, and
 * leaves metadata from an earlier success in place.
 *
 * @returns how the lookup went, or "skipped" when there was nothing to do
 */
export const updateIdentifier = async (
  db: PrismaClient,
  identifierType: string,
  rawIdentifier: string,
): Promise<"skipped" | Status> => {
  const scraper = findScraper(identifierType);

  if (!scraper) {
    return "skipped";
  }

  const identifier = normalizeIdentifier(identifierType, rawIdentifier);
  const key = { identifier, identifierType };
  const where = { identifierType_identifier: key };

  const stored = await db.identifierMetadata.findUnique({
    select: { nextFetchAt: true },
    where,
  });

  if (stored && stored.nextFetchAt > new Date()) {
    return "skipped";
  }

  const recordAttempt = async (
    status: Status,
    lastError: string,
    nextFetchAt: Date,
  ) => {
    const attempt = {
      lastError,
      nextFetchAt,
      status,
    };

    await db.identifierMetadata.upsert({
      create: { ...key, ...attempt },
      update: attempt,
      where,
    });

    return status;
  };

  let result;

  try {
    result = await scraper.scrape(identifier);

    if (result) {
      result.details = scraper.detailsSchema.parse(result.details);
    }
  } catch (error) {
    // Nothing is wrong with the identifier: it is due when the limit resets
    if (error instanceof RateLimitError) {
      return recordAttempt("rateLimited", error.message, error.retryAt);
    }

    console.error(`Lookup failed for ${identifierType} ${identifier}`, error);

    return recordAttempt(
      "failed",
      (error instanceof Error ? error.message : String(error)).slice(0, 500),
      new Date(Date.now() + RETRY_AFTER_MS.failed),
    );
  }

  if (!result) {
    return recordAttempt(
      "notFound",
      "",
      new Date(Date.now() + RETRY_AFTER_MS.notFound),
    );
  }

  const { details, metrics, ...shared } = result;
  const now = new Date();

  const data = {
    ...shared,
    details: details as Prisma.InputJsonObject,
    fetchedAt: now,
    lastError: "",
    nextFetchAt: new Date(now.getTime() + RETRY_AFTER_MS.ok),
    status: "ok" as const,
  };

  await db.$transaction([
    db.identifierMetadata.upsert({
      create: { ...key, ...data },
      update: data,
      where,
    }),
    ...metrics.map(({ metric, source, value }) => {
      const id = { ...key, metric, source };

      return db.identifierMetric.upsert({
        create: { ...id, value },
        update: { value },
        where: { identifierType_identifier_metric_source: id },
      });
    }),
  ]);

  return "ok";
};
