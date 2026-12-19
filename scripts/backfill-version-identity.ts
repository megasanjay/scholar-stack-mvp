/**
 * One-time: move a collection's type and subject identifier from Collection
 * onto each of its versions. Delete this script once every database has had it.
 *
 *   pnpm scripts:backfill:version-identity --dry-run   # only count
 *   pnpm scripts:backfill:version-identity
 *
 * Run it BEFORE `pnpm prisma:db:push`: pushing first would drop the old columns
 * and their values. It adds the new columns, gives every version its
 * collection's current values, and drops the old columns, all in one
 * transaction. The database then matches prisma/schema.prisma, so a push has
 * nothing left to do. Running it again does nothing.
 *
 * Uses raw SQL, because the Prisma client only knows the new columns.
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../shared/generated/client";

const COLUMNS = ["type", "subjectIdentifier", "subjectIdentifierType"];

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
  console.log(`Database: ${new URL(connectionString).host}`);

  const oldColumns = await prisma.$queryRaw<{ name: string }[]>`
    SELECT column_name::text AS name
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'Collection'
      AND column_name = ANY(${COLUMNS})`;

  if (oldColumns.length === 0) {
    console.log("Nothing to do: Collection no longer has these columns.");

    return;
  }

  if (oldColumns.length !== COLUMNS.length) {
    throw new Error(
      `Collection only has ${oldColumns.map(({ name }) => name).join(", ")}; expected all of ${COLUMNS.join(", ")}`,
    );
  }

  if (values["dry-run"]) {
    const count = await prisma.version.count();

    console.log(`${count} version(s) would be updated.`);

    return;
  }

  const updated = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`
        ALTER TABLE "Version"
          ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT 'other',
          ADD COLUMN IF NOT EXISTS "subjectIdentifierType" TEXT,
          ADD COLUMN IF NOT EXISTS "subjectIdentifier" TEXT`;

      const count = await tx.$executeRaw`
        UPDATE "Version" AS v
        SET "type" = c."type",
            "subjectIdentifierType" = c."subjectIdentifierType",
            "subjectIdentifier" = c."subjectIdentifier"
        FROM "Collection" AS c
        WHERE c."id" = v."collectionId"`;

      await tx.$executeRaw`
        ALTER TABLE "Collection"
          DROP COLUMN "type",
          DROP COLUMN "subjectIdentifierType",
          DROP COLUMN "subjectIdentifier"`;

      return count;
    },
    { timeout: 60_000 },
  );

  console.log(`Updated ${updated} version(s).`);
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
