import type { H3Event } from "h3";
import type { Prisma } from "#shared/generated/client";

/**
 * Record a move in the collection's log, which moves along with it, and in the
 * logs of the workspaces it left and joined.
 */
export default async function logCollectionMove(
  tx: Prisma.TransactionClient,
  event: H3Event,
  collectionId: number,
  fromWorkspaceId: string,
  toWorkspaceId: string,
) {
  const from = await tx.workspace.findUniqueOrThrow({
    select: { title: true },
    where: { id: fromWorkspaceId },
  });

  const to = await tx.workspace.findUniqueOrThrow({
    select: { title: true },
    where: { id: toWorkspaceId },
  });

  const version = await tx.version.findFirst({
    orderBy: { created: "desc" },
    select: { collectionTitle: true },
    where: { collectionId },
  });

  const title = version?.collectionTitle || "Untitled collection";

  await logActivity(tx, event, { action: "collection.move", collectionId });

  await logActivity(tx, event, {
    action: "collection.moveOut",
    summary: `${title}, to ${to.title}`,
    workspaceId: fromWorkspaceId,
  });

  await logActivity(tx, event, {
    action: "collection.moveIn",
    summary: `${title}, from ${from.title}`,
    workspaceId: toWorkspaceId,
  });
}
