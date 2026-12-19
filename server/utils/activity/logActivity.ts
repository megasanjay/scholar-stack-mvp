import type { H3Event } from "h3";
import type { Prisma } from "#shared/generated/client";

type ActivityEntry = {
  action: ActivityAction;
  /** The person a team change is about. Never put a name in the summary */
  subjectId?: string;
  /** What was changed, e.g. the resource's title */
  summary?: string;
  /** The resource or relation that was changed */
  targetId?: string;
  versionId?: number;
} & (
  | { collectionId: number; workspaceId?: never }
  | { collectionId?: never; workspaceId: string }
);

interface ActivityActor {
  agent: { id: string; name: string } | null;
  userId: string;
}

/**
 * Like logActivity, for when the request can't say who made the change, such
 * as someone joining a workspace while they sign up.
 */
export const recordActivity = async (
  tx: Prisma.TransactionClient,
  { agent, userId }: ActivityActor,
  entry: ActivityEntry,
) => {
  await tx.activity.create({
    data: {
      action: entry.action,
      agentName: agent?.name ?? null,
      collectionId: entry.collectionId ?? null,
      subjectId: entry.subjectId ?? null,
      summary: entry.summary ?? "",
      targetId: entry.targetId ?? null,
      tokenId: agent?.id ?? null,
      userId,
      versionId: entry.versionId ?? null,
      workspaceId: entry.workspaceId ?? null,
    },
  });
};

/**
 * Record a change to a collection or a workspace, made by whoever sent the
 * request: a signed-in user, or an agent acting as one.
 *
 * @param tx - The transaction that makes the change, so neither is saved
 * without the other
 */
export default async function logActivity(
  tx: Prisma.TransactionClient,
  event: H3Event,
  entry: ActivityEntry,
) {
  await recordActivity(tx, await requireUserOrAgent(event), entry);
}
