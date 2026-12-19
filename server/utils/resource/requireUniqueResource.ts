import type { Prisma } from "#shared/generated/client";

interface ResourceIdentity {
  identifier: string;
  identifierType: string;
  versionLabel?: string | null;
}

const keyOf = ({
  identifier,
  identifierType,
  versionLabel,
}: ResourceIdentity) =>
  [
    identifierType,
    normalizeIdentifier(identifierType, identifier).toLowerCase(),
    (versionLabel ?? "").trim().toLowerCase(),
  ].join(" ");

/**
 * Throw a 409 if the draft already has a resource with this identifier and
 * version label. Publishing would refuse it (validateCollectionDraftVersion),
 * and agents that retry a request would otherwise add it twice.
 *
 * Call it after lockDraftVersion, in the same transaction as the change.
 *
 * @param exceptId - The resource being edited, which may keep its identifier
 */
export default async function requireUniqueResource(
  tx: Prisma.TransactionClient,
  versionId: number,
  resource: ResourceIdentity,
  exceptId?: string,
) {
  const candidates = await tx.resource.findMany({
    select: {
      id: true,
      action: true,
      identifier: true,
      identifierType: true,
      versionLabel: true,
    },
    where: { identifierType: resource.identifierType, versionId },
  });

  const duplicate = candidates.find(
    (candidate) =>
      candidate.id !== exceptId && keyOf(candidate) === keyOf(resource),
  );

  if (duplicate) {
    throw createError({
      data: { resourceId: duplicate.id },
      statusCode: 409,
      statusMessage:
        duplicate.action === "delete"
          ? "A resource with this identifier and version label is marked for deletion. Restore it instead."
          : "This collection already has a resource with this identifier and version label",
    });
  }
}
