/**
 * Looks up every identifier that resources use and that is due: new, last
 * updated over a week ago, or failed earlier. Runs once and exits, so schedule
 * it as often as new identifiers should show up; what isn't due is skipped.
 *
 *   pnpm scrapers:run
 *
 * Runs apart from the app and needs only DATABASE_URL, plus an optional GITHUB_TOKEN. The app just reads the
 * tables this fills: IdentifierMetadata and IdentifierMetric.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../shared/generated/client";
import { normalizeIdentifier } from "../shared/utils/identifier";
import { SCRAPED_IDENTIFIER_TYPES } from "./index";
import { updateIdentifier } from "./updateIdentifier";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const keyOf = (identifierType: string, identifier: string) =>
  `${identifierType}:${identifier}`;

const main = async () => {
  const [resources, notDue] = await Promise.all([
    prisma.resource.findMany({
      distinct: ["identifierType", "identifier"],
      select: { identifier: true, identifierType: true },
      where: { identifierType: { in: SCRAPED_IDENTIFIER_TYPES } },
    }),
    prisma.identifierMetadata.findMany({
      select: { identifier: true, identifierType: true },
      where: { nextFetchAt: { gt: new Date() } },
    }),
  ]);

  // Two spellings of one identifier are one lookup
  const due = new Map(
    resources.map(({ identifierType, identifier }) => {
      const normalized = normalizeIdentifier(identifierType, identifier);

      return [
        keyOf(identifierType, normalized),
        { identifier: normalized, identifierType },
      ];
    }),
  );

  for (const { identifier, identifierType } of notDue) {
    due.delete(keyOf(identifierType, identifier));
  }

  console.log(`${due.size} identifiers to look up`);

  const counts = {
    failed: 0,
    notFound: 0,
    ok: 0,
    rateLimited: 0,
    skipped: 0,
  };

  // One at a time, to go easy on the sources. getJson keeps to their limits.
  for (const { identifier, identifierType } of due.values()) {
    const outcome = await updateIdentifier(prisma, identifierType, identifier);

    counts[outcome] += 1;

    if (outcome === "notFound") {
      console.log(`Not found: ${identifierType} ${identifier}`);
    }
  }

  console.log(
    `${counts.ok} updated, ${counts.notFound} not found, ${counts.failed} failed, ${counts.rateLimited} put off by a rate limit`,
  );

  if (counts.failed > 0) {
    process.exitCode = 1;
  }
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
