import { createId } from "@paralleldrive/cuid2";
import type { H3Event } from "h3";
import type { z } from "zod";
import type { Prisma } from "#shared/generated/client";

interface NewResource {
  /** See requireUniqueResource */
  anyVersionLabel?: boolean;
  collectionId: number;
  resource: z.infer<typeof resourceCreateBodySchema>;
  versionId: number;
}

/**
 * Add a resource to a draft and log it. Throws a 409 if the draft already has
 * it. Call it after lockDraftVersion, in the same transaction.
 */
export default async function createDraftResource(
  tx: Prisma.TransactionClient,
  event: H3Event,
  { anyVersionLabel = false, collectionId, resource, versionId }: NewResource,
) {
  await requireUniqueResource(tx, versionId, resource, { anyVersionLabel });

  // A new resource starts its own canonical lineage: canonicalId = its own id
  const resourceId = createId();

  const created = await tx.resource.create({
    data: {
      id: resourceId,
      title: resource.title,
      action: "create",
      canonicalId: resourceId,
      description: resource.description,
      identifier: resource.identifier,
      identifierType: resource.identifierType,
      resourceSubType: resource.resourceSubType || null,
      resourceType: resource.resourceType,
      versionId,
      versionLabel: resource.versionLabel || null,
    },
  });

  await logActivity(tx, event, {
    action: "resource.create",
    collectionId,
    summary: resource.title,
    targetId: resourceId,
    versionId,
  });

  return created;
}
