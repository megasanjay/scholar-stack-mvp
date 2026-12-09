/**
 * Assign, change or clear an organization workspace's public slug.
 *
 *   pnpm scripts:assign:workspace:slug <workspaceId> <slug>
 *   pnpm scripts:assign:workspace:slug <workspaceId> --clear
 *
 * The previous slug, if any, is kept in WorkspaceSlugRedirect so old
 * /org/<slug> links keep working and nobody else can claim it.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../shared/generated/client";
import {
  normalizeWorkspaceSlug,
  workspaceSlugError,
} from "../shared/utils/workspaceSlug";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

class UsageError extends Error {}

const main = async () => {
  const [workspaceId, rawSlug] = process.argv.slice(2);

  if (!workspaceId || !rawSlug) {
    throw new UsageError(
      "Usage: pnpm scripts:assign:workspace:slug <workspaceId> <slug | --clear>",
    );
  }

  const slug = rawSlug === "--clear" ? null : normalizeWorkspaceSlug(rawSlug);

  if (slug) {
    const error = workspaceSlugError(slug);

    if (error) throw new UsageError(error);
  }

  await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.findUnique({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new UsageError(`Workspace ${workspaceId} not found`);
    }

    if (workspace.type !== "organization") {
      throw new UsageError("Only organization workspaces can have a slug");
    }

    if (workspace.slug === slug) {
      console.log(`Workspace already has slug ${slug ?? "(none)"}`);

      return;
    }

    if (slug) {
      const taken = await tx.workspace.findUnique({ where: { slug } });

      if (taken) {
        throw new UsageError(
          `"${slug}" is already used by workspace ${taken.id}`,
        );
      }

      const redirect = await tx.workspaceSlugRedirect.findUnique({
        where: { slug },
      });

      if (redirect && redirect.workspaceId !== workspaceId) {
        throw new UsageError(
          `"${slug}" is a former slug of workspace ${redirect.workspaceId} and still redirects there`,
        );
      }

      // Taking back one of its own former slugs: it is current again
      if (redirect) {
        await tx.workspaceSlugRedirect.delete({ where: { slug } });
      }
    }

    // Keep the old slug redirecting here
    if (workspace.slug) {
      await tx.workspaceSlugRedirect.create({
        data: { slug: workspace.slug, workspaceId },
      });
    }

    await tx.workspace.update({
      data: { slug },
      where: { id: workspaceId },
    });

    console.log(
      `Workspace "${workspace.title}" (${workspaceId}): ${workspace.slug ?? "(none)"} -> ${slug ?? "(none)"}`,
    );
  });
};

main()
  .catch((error) => {
    console.error(
      error instanceof UsageError ? `Error: ${error.message}` : error,
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
