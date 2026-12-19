import type { Prisma } from "#shared/generated/client";

/**
 * The provenance a draft would be published with. When publishing, call it
 * after locking the draft and before changing it.
 * @param userId - Who is publishing it
 * @param tx - Pass the transaction client when called inside a transaction
 */
export default async function draftProvenance(
  draft: { id: number; collectionId: number },
  userId: string,
  tx?: Prisma.TransactionClient,
) {
  const client = tx ?? prisma;
  const where = { versionId: draft.id };

  const user = await client.user.findUnique({
    select: { familyName: true, givenName: true },
    where: { id: userId },
  });

  const previous = await client.version.findFirst({
    orderBy: { created: "desc" },
    select: { provenance: true },
    where: { collectionId: draft.collectionId, published: true },
  });

  const resources = await client.resource.findMany({
    select: { id: true, action: true, canonicalId: true },
    where,
  });

  const internalRelations = await client.internalRelation.findMany({
    select: { id: true, action: true, sourceId: true, targetId: true },
    where,
  });

  const externalRelations = await client.externalRelation.findMany({
    select: { id: true, action: true, sourceId: true },
    where,
  });

  const entries = await client.activity.findMany({
    orderBy: { created: "asc" },
    select: {
      action: true,
      agentName: true,
      created: true,
      targetId: true,
      userId: true,
    },
    where: { ...where, targetId: { not: null } },
  });

  return buildProvenance({
    approvedBy: activityPersonName(user) ?? DELETED_USER_NAME,
    entries,
    previousAgentResourceIds:
      (previous?.provenance as VersionProvenance | null)?.agentResourceIds ??
      [],
    relations: [...internalRelations, ...externalRelations],
    resources,
  });
}
