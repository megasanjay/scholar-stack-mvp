import { Kysely } from "kysely";
import { PostgresJSDialect } from "kysely-postgres-js";
import postgres from "postgres";
import type { DB } from "#shared/generated/kysely";

// Postgres's ID for `timestamp without time zone`
const TIMESTAMP_OID = 1114;

// Create a single Kysely instance (and connection pool) per server process.
// Creating one per call leaks a new pool on every request.
const kyselySingleton = () => {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  // Passing the full connection string lets postgres.js handle URL-encoded
  // credentials and query params such as `sslmode`.
  return new Kysely<DB>({
    dialect: new PostgresJSDialect({
      postgres: postgres(connectionString, {
        types: {
          // Prisma stores UTC in `timestamp` columns, which carry no timezone.
          // postgres.js would read them in the server's own timezone
          timestamp: {
            from: [TIMESTAMP_OID],
            parse: (value: string) => new Date(`${value.replace(" ", "T")}Z`),
            serialize: (value: Date | string) =>
              value instanceof Date ? value.toISOString() : value,
            to: TIMESTAMP_OID,
          },
        },
      }),
    }),
  });
};

// eslint-disable-next-line no-shadow-restricted-names
declare const globalThis: {
  kyselyGlobal: ReturnType<typeof kyselySingleton>;
} & typeof global;

const db = globalThis.kyselyGlobal ?? kyselySingleton();

if (process.env.NODE_ENV !== "production") {
  // Reuse the instance across HMR reloads in dev
  globalThis.kyselyGlobal = db;
}

export default function () {
  return db;
}
