import process from "node:process";

import { defineConfig } from "prisma/config";

// Prisma 7 no longer loads .env automatically.
try {
  process.loadEnvFile();
} catch {
  // No .env file (e.g. CI/Docker): rely on the environment.
}

export default defineConfig({
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
  migrations: {
    path: "prisma/migrations",
  },
  schema: "prisma/schema.prisma",
});
