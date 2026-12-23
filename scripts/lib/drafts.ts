/**
 * Validate, publish and clone collection drafts the way the API does it, for
 * scripts that write collections straight to the database
 * (seed-demo-collections.ts, import-curated-collections.ts).
 *
 * Mirrors server/api/collections/[collectionid]/publish.post.ts,
 * server/utils/collection/collectionNewVersion.ts and
 * server/utils/collection/validateCollectionDraftVersion.ts.
 */
import { createId } from "@paralleldrive/cuid2";
import RELATION_TYPE_JSON from "../../app/assets/json/relation-type.json";
import type { Prisma } from "../../shared/generated/client";
import { externalRelationKey } from "../../shared/utils/externalRelationKey";
import { validateIdentifier } from "../../shared/utils/identifier";
import { nextVersionName } from "../../shared/utils/nextVersionName";
import {
  isValidResourceSubType,
  isValidResourceType,
} from "../../shared/utils/resourceType";
import { isValidRelationType } from "../../shared/utils/vocabulary";

export type Tx = Prisma.TransactionClient;

export const MIRRORS = new Map(
  RELATION_TYPE_JSON.map((type) => [type.value, type.mirror ?? ""]),
);

/** Relation types that need a version label on the resources they join */
export const VERSION_RELATION_TYPES = new Set([
  "IsNewVersionOf",
  "IsPreviousVersionOf",
  "IsVersionOf",
]);

/** What makes a resource unique in a version, as validateCollectionDraftVersion checks it */
export const identifierKey = (r: {
  identifier: string;
  identifierType: string;
  versionLabel?: string | null;
}) =>
  `${r.identifierType}:${r.identifier.trim().toLowerCase()}:${r.versionLabel?.trim().toLowerCase()}`;

/**
 * The checks of server/utils/collection/validateCollectionDraftVersion.ts,
 * plus the per-field checks the API runs when items are created
 */
export const validateDraft = async (tx: Tx, versionId: number) => {
  const version = await tx.version.findUniqueOrThrow({
    include: { ExternalRelation: true, InternalRelation: true, Resource: true },
    where: { id: versionId },
  });

  const errors: string[] = [];
  const identifiers = new Set<string>();
  const byId = new Map(version.Resource.map((r) => [r.id, r]));

  for (const r of version.Resource) {
    if (!r.title || !r.identifier || !r.identifierType || !r.resourceType) {
      errors.push(`Resource ${r.id} is missing a required field`);
    }

    if (!isValidResourceType(r.resourceType)) {
      errors.push(`Resource ${r.id} has unknown type ${r.resourceType}`);
    }

    if (
      r.resourceSubType &&
      !isValidResourceSubType(r.resourceType, r.resourceSubType)
    ) {
      errors.push(
        `Resource ${r.id}: sub type ${r.resourceSubType} does not belong to ${r.resourceType}`,
      );
    }

    const identifierError = validateIdentifier(r.identifierType, r.identifier);

    if (identifierError) {
      errors.push(`Resource ${r.id}: ${identifierError} (${r.identifier})`);
    }

    const key = identifierKey(r);

    if (identifiers.has(key)) {
      errors.push(`Resource ${r.id}: identifier is not unique`);
    }

    identifiers.add(key);
  }

  const seen = new Set<string>();

  // Publishing removes relations marked for deletion
  const internalRelations = version.InternalRelation.filter(
    (r) => r.action !== "delete",
  );
  const externalRelations = version.ExternalRelation.filter(
    (r) => r.action !== "delete",
  );

  for (const r of internalRelations) {
    if (!isValidRelationType(r.type)) {
      errors.push(`Relation ${r.id} has unknown type ${r.type}`);
    }

    if (r.sourceId === r.targetId) {
      errors.push(`Relation ${r.id} has the same source and target`);
    }

    const key = `${r.sourceId}:${r.targetId}:${r.type}`;
    const flipped = `${r.targetId}:${r.sourceId}:${r.type}`;

    if (seen.has(key) || seen.has(flipped)) {
      errors.push(`Relation ${r.id} is a duplicate`);
    }

    seen.add(key);
    seen.add(flipped);

    if (
      VERSION_RELATION_TYPES.has(r.type) &&
      (!byId.get(r.sourceId)?.versionLabel ||
        !byId.get(r.targetId)?.versionLabel)
    ) {
      errors.push(`Relation ${r.id} needs a version label on both resources`);
    }

    const mirror = MIRRORS.get(r.type);

    if (
      mirror &&
      internalRelations.some(
        (other) =>
          other.sourceId === r.targetId &&
          other.targetId === r.sourceId &&
          other.type === mirror,
      )
    ) {
      errors.push(`Relation ${r.id} has a mirror relation`);
    }
  }

  seen.clear();

  for (const r of externalRelations) {
    if (!isValidRelationType(r.type) || !isValidResourceType(r.resourceType)) {
      errors.push(`External relation ${r.id} has an unknown type`);
    }

    const identifierError = validateIdentifier(r.targetType, r.target);

    if (identifierError) {
      errors.push(
        `External relation ${r.id}: ${identifierError} (${r.target})`,
      );
    }

    const key = externalRelationKey(r);

    if (seen.has(key)) {
      errors.push(`External relation ${r.id} is a duplicate`);
    }

    seen.add(key);

    if (
      VERSION_RELATION_TYPES.has(r.type) &&
      !byId.get(r.sourceId)?.versionLabel
    ) {
      errors.push(
        `External relation ${r.id} needs a version label on its source`,
      );
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Draft version ${versionId} is not valid:\n  ${errors.join("\n  ")}`,
    );
  }
};

/** Made-up counters for demo data. Leave out for real collections */
export interface PublishStats {
  clicks: () => number;
}

/** server/api/collections/[collectionid]/publish.post.ts, without the new draft */
export const publishDraft = async (
  tx: Tx,
  collectionId: number,
  changelog: string,
  stats?: PublishStats,
) => {
  const draft = await tx.version.findFirstOrThrow({
    include: { ExternalRelation: true, InternalRelation: true, Resource: true },
    where: { collectionId, published: false },
  });

  await validateDraft(tx, draft.id);

  const lastPublished = await tx.version.findFirst({
    orderBy: { publishedOn: "desc" },
    where: { collectionId, published: true },
  });

  const name = nextVersionName(lastPublished?.name);

  await tx.version.update({
    data: {
      changelog,
      name,
      published: true,
      publishedOn: new Date(),
    },
    where: { id: draft.id },
  });

  await tx.resource.deleteMany({
    where: {
      id: {
        in: draft.Resource.filter((r) => r.action === "delete").map(
          (r) => r.id,
        ),
      },
    },
  });

  const kept = draft.Resource.filter((r) => r.action !== "delete");

  if (stats) {
    // Drafts' clicks are never shown, so only published resources get some
    for (const resource of kept) {
      await tx.resource.update({
        data: {
          action: null,
          clicks: stats.clicks(),
          originalResourceId: null,
        },
        where: { id: resource.id },
      });
    }
  } else {
    await tx.resource.updateMany({
      data: { action: null, originalResourceId: null },
      where: { id: { in: kept.map((r) => r.id) } },
    });
  }

  await tx.externalRelation.deleteMany({
    where: {
      id: {
        in: draft.ExternalRelation.filter((r) => r.action === "delete").map(
          (r) => r.id,
        ),
      },
    },
  });

  await tx.internalRelation.deleteMany({
    where: {
      id: {
        in: draft.InternalRelation.filter((r) => r.action === "delete").map(
          (r) => r.id,
        ),
      },
    },
  });

  const keptRelations = {
    data: { action: null, originalRelationId: null },
    where: { versionId: draft.id },
  };

  await tx.externalRelation.updateMany(keptRelations);
  await tx.internalRelation.updateMany(keptRelations);

  return name;
};

/** server/utils/collection/collectionNewVersion.ts, for a collection whose latest version is published */
export const cloneNextDraft = async (tx: Tx, collectionId: number) => {
  const latest = await tx.version.findFirstOrThrow({
    include: { ExternalRelation: true, InternalRelation: true, Resource: true },
    orderBy: { created: "desc" },
    where: { collectionId },
  });

  if (!latest.published) {
    throw new Error(`Collection ${collectionId} already has a draft`);
  }

  const draft = await tx.version.create({
    data: {
      name: "Draft",
      changelog: "",
      collectionId,
      collectionDescription: latest.collectionDescription,
      collectionTitle: latest.collectionTitle,
      creators: latest.creators ?? [],
      education: latest.education ?? [],
      endDate: latest.endDate,
      endDatePrecision: latest.endDatePrecision,
      fundingReferences: latest.fundingReferences ?? [],
      keywords: latest.keywords,
      license: latest.license,
      positions: latest.positions ?? [],
      startDate: latest.startDate,
      startDatePrecision: latest.startDatePrecision,
      subjectIdentifier: latest.subjectIdentifier,
      subjectIdentifierType: latest.subjectIdentifierType,
      type: latest.type,
      websiteUrl: latest.websiteUrl,
    },
  });

  const cloneIds = new Map<string, string>();

  await tx.resource.createMany({
    data: latest.Resource.map((r) => {
      const id = createId();

      cloneIds.set(r.id, id);

      return {
        id,
        title: r.title,
        action: "clone",
        canonicalId: r.canonicalId,
        description: r.description,
        identifier: r.identifier,
        identifierType: r.identifierType,
        lineageId: r.lineageId,
        originalResourceId: r.id,
        resourceSubType: r.resourceSubType,
        resourceType: r.resourceType,
        versionId: draft.id,
        versionLabel: r.versionLabel,
      };
    }),
  });

  const cloneOf = (id: string) => {
    const clone = cloneIds.get(id);

    if (!clone) throw new Error(`Resource ${id} was not cloned`);

    return clone;
  };

  await tx.externalRelation.createMany({
    data: latest.ExternalRelation.map((r) => ({
      action: "clone",
      originalRelationId: r.id,
      resourceType: r.resourceType,
      sourceId: cloneOf(r.sourceId),
      target: r.target,
      targetType: r.targetType,
      type: r.type,
      versionId: draft.id,
    })),
  });

  await tx.internalRelation.createMany({
    data: latest.InternalRelation.map((r) => ({
      action: "clone",
      originalRelationId: r.id,
      resourceType: r.resourceType,
      sourceId: cloneOf(r.sourceId),
      targetId: cloneOf(r.targetId),
      type: r.type,
      versionId: draft.id,
    })),
  });

  return draft.id;
};
