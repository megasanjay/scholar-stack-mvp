import type { Prisma } from "#shared/generated/client";

interface ResourceIdentity {
  identifier: string;
  identifierType: string;
  versionLabel?: string | null;
}

/** The identifier in the one spelling that duplicates are compared by */
export const resourceIdentifierOf = ({
  identifier,
  identifierType,
}: ResourceIdentity) =>
  normalizeIdentifier(identifierType, identifier).toLowerCase();

export const resourceLabelOf = ({ versionLabel }: ResourceIdentity) =>
  (versionLabel ?? "").trim().toLowerCase();

interface Options {
  /**
   * Also refuse the same identifier with another version label. For agents:
   * theirs is more likely a duplicate than a second version
   */
  anyVersionLabel?: boolean;
  /** The resource being edited, which may keep its identifier */
  exceptId?: string;
}

/**
 * Throw a 409 if the draft already has a resource with this identifier and
 * version label. Publishing would refuse it (validateCollectionDraftVersion),
 * and agents that retry a request would otherwise add it twice.
 *
 * Call it after lockDraftVersion, in the same transaction as the change.
 */
export default async function requireUniqueResource(
  tx: Prisma.TransactionClient,
  versionId: number,
  resource: ResourceIdentity,
  { anyVersionLabel = false, exceptId }: Options = {},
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

  const matches = candidates.filter(
    (candidate) =>
      candidate.id !== exceptId &&
      resourceIdentifierOf(candidate) === resourceIdentifierOf(resource),
  );

  const sameLabel = matches.find(
    (candidate) => resourceLabelOf(candidate) === resourceLabelOf(resource),
  );

  // Prefer one that is still in the draft over one marked for deletion
  const duplicate =
    sameLabel ??
    (anyVersionLabel
      ? (matches.find(({ action }) => action !== "delete") ?? matches[0])
      : undefined);

  if (!duplicate) return;

  let statusMessage =
    "This collection already has a resource with this identifier and version label";

  if (duplicate.action === "delete") {
    statusMessage = sameLabel
      ? "A resource with this identifier and version label is marked for deletion. Restore it instead."
      : "A resource with this identifier is marked for deletion. Restore it instead.";
  } else if (!sameLabel) {
    statusMessage =
      "This collection already has a resource with this identifier, under another version label. Update it, or use new-version with the new release's own identifier.";
  }

  throw createError({
    data: { resourceId: duplicate.id },
    statusCode: 409,
    statusMessage,
  });
}
