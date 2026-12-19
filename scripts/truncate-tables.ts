/**
 * Clear collection data from the database, keeping accounts and workspaces.
 *
 *   pnpm scripts:truncate:tables
 *   pnpm scripts:truncate:tables --force   # allow a non-local DATABASE_URL
 *
 * Kept: User, LinkedAccount, Workspace, WorkspaceMember,
 * WorkspaceSlugRedirect, Feedback, AgentToken.
 *
 * Cleared: Collection and everything that cascades from it (CollectionAccess,
 * CollectionMoveRequest, Starred, Version, Resource, InternalRelation,
 * ExternalRelation, AgentTokenCollection, Doi, DoiUpdate, Activity, including
 * the workspaces' entries), plus Invite and Notification. One TRUNCATE statement, so either
 * every table is cleared or none is.
 *
 * IDs carry on from where they were: a c<collectionId> or v<versionId> must
 * never be given to something else (dev/mermaid/19-public-identifiers.md).
 *
 * Workspace members are kept so `pnpm scripts:seed:demo` can seed straight
 * afterwards.
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../shared/generated/client";

const LOCAL_HOSTS = new Set(["127.0.0.1", "::1", "[::1]", "localhost"]);

const { values } = parseArgs({
  options: { force: { default: false, type: "boolean" } },
});

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const host = new URL(connectionString).hostname;

if (!LOCAL_HOSTS.has(host) && !values.force) {
  console.error(
    `Refusing to truncate tables on non-local host "${host}". Pass --force to run anyway.`,
  );
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const main = async () => {
  console.log(`Truncating collection data on ${host}...`);

  await prisma.$executeRaw`TRUNCATE TABLE "Collection", "Invite", "Notification" CASCADE`;

  console.log("Done.");
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
