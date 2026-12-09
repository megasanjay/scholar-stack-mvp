import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // process.env instead of prisma's env() helper: env() throws when the
    // variable is unset, which breaks `prisma generate` (postinstall/build)
    // where no database is needed. Commands that connect (migrate, db push,
    // studio) still fail clearly if DATABASE_URL is missing.
    url: process.env.DATABASE_URL,
  },
});
