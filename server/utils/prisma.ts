import { PrismaClient } from "#shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prismaClientSingleton = () => {
  // Version.provenance is an internal record, so it is left out of every result
  // unless a query selects it. The cast keeps the client interchangeable with
  // Prisma.TransactionClient; the types still list the column
  return new PrismaClient({
    adapter,
    omit: { version: { provenance: true } },
  }) as unknown as PrismaClient;
};

// eslint-disable-next-line no-shadow-restricted-names
declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton>;
} & typeof global;

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

export default prisma;

if (process.env.NODE_ENV !== "production") {
  globalThis.prismaGlobal = prisma;
}
