/**
 * Delete collection activity older than a year. Runs once and exits.
 * .github/workflows/prune-activity.yml runs it weekly.
 *
 *   pnpm scripts:prune:activity
 *   pnpm scripts:prune:activity --dry-run   # only count what would be deleted
 *
 * Kept however old they are:
 * - Workspace entries: who was given access is worth keeping, and there are few
 * - Entries of a draft that is still open, which label what agents changed
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../shared/generated/client";
import type { Prisma } from "../shared/generated/client";

const RETENTION_DAYS = 365;

// Small deletes, so the app's own writes never wait long
const BATCH_SIZE = 5000;

const { values } = parseArgs({
  options: { "dry-run": { default: false, type: "boolean" } },
});

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const main = async () => {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const where: Prisma.ActivityWhereInput = {
    collectionId: { not: null },
    created: { lt: cutoff },
    OR: [{ versionId: null }, { version: { published: true } }],
  };

  if (values["dry-run"]) {
    const count = await prisma.activity.count({ where });

    console.log(`${count} entries from before ${cutoff.toISOString()}`);

    return;
  }

  let deleted = 0;

  while (true) {
    const batch = await prisma.activity.findMany({
      select: { id: true },
      take: BATCH_SIZE,
      where,
    });

    if (batch.length === 0) break;

    const { count } = await prisma.activity.deleteMany({
      where: { id: { in: batch.map(({ id }) => id) } },
    });

    deleted += count;
  }

  console.log(`Deleted ${deleted} entries from before ${cutoff.toISOString()}`);
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
