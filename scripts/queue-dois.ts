/**
 * Ask for DOIs for versions that were published before DOIs were set up, or
 * send the metadata of existing ones again. The running app registers them
 * within minutes. Versions published since don't need this.
 *
 *   pnpm scripts:queue:dois --collection 2 --collection 5
 *   pnpm scripts:queue:dois --all
 *   pnpm scripts:queue:dois --all --dry-run   # only list the versions
 *
 * With a real prefix this can't be undone: a registered DOI can't be deleted.
 * Check that the collections aren't demos or tests first.
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { queueDois } from "../server/utils/doi/queueDois";
import { PrismaClient } from "../shared/generated/client";

const { values } = parseArgs({
  options: {
    all: { default: false, type: "boolean" },
    collection: { default: [], multiple: true, type: "string" },
    "dry-run": { default: false, type: "boolean" },
  },
});

const connectionString = process.env.DATABASE_URL;
const prefix = process.env.DATACITE_PREFIX?.trim();
const collectionIds = values.collection.map(Number);

if (!connectionString || !prefix) {
  console.error("DATABASE_URL and DATACITE_PREFIX must be set.");
  process.exit(1);
}

if (
  values.all === collectionIds.length > 0 ||
  !collectionIds.every((id) => Number.isInteger(id) && id > 0)
) {
  console.error("Pass --collection <number>, once or more, or --all.");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const main = async () => {
  console.log(`Database: ${new URL(connectionString).host}`);
  console.log(`Prefix: ${prefix}`);

  const collections = await prisma.collection.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true,
      Version: {
        orderBy: { created: "asc" },
        select: { id: true, collectionTitle: true },
        where: { published: true },
      },
    },
    where: {
      private: false,
      Version: { some: { published: true } },
      ...(!values.all && { id: { in: collectionIds } }),
    },
  });

  for (const { id, Version: versions } of collections) {
    const versionIds = versions.map((version) => version.id);

    if (!values["dry-run"]) {
      await prisma.$transaction((tx) => queueDois(tx, prefix, id, versionIds));
    }

    console.log(
      `c${id} ${versions.at(-1)?.collectionTitle}: ${versionIds.map((versionId) => `v${versionId}`).join(", ")}`,
    );
  }

  console.log(
    `${values["dry-run"] ? "Would queue" : "Queued"} ${collections.length} collection(s)`,
  );
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
