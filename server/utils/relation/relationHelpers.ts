import type { H3Event } from "h3";
import { z } from "zod";
import type { Prisma } from "#shared/generated/client";
import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

const RELATION_TYPES = new Set(RELATION_TYPE_JSON.map((r) => r.value));
const RESOURCE_TYPES = new Set(RESOURCE_TYPE_JSON.map((r) => r.value));

const relationTypeSchema = z
  .string()
  .refine((value) => RELATION_TYPES.has(value), "Unknown relation type");

const resourceTypeSchema = z
  .string()
  .refine((value) => RESOURCE_TYPES.has(value), "Unknown resource type");

const EXTERNAL_ERROR = "Must be true or false";

/**
 * The target of a relation. `external: false` points at another resource in
 * this collection, `external: true` points at an identifier outside of it.
 * Internal relations take their resource type from the target resource.
 */
const relationTargetSchema = z.discriminatedUnion(
  "external",
  [
    z
      .object({
        external: z.literal(false),
        target: z.string().min(1),
        type: relationTypeSchema,
      })
      .strict(),
    z
      .object({
        external: z.literal(true),
        resourceType: resourceTypeSchema,
        target: z.string().trim().min(1),
        targetType: z.string().min(1),
        type: relationTypeSchema,
      })
      .strict(),
  ],
  EXTERNAL_ERROR,
);

export const relationCreateBodySchema = z.discriminatedUnion(
  "external",
  [
    relationTargetSchema.options[0].extend({ source: z.string().min(1) }),
    relationTargetSchema.options[1].extend({ source: z.string().min(1) }),
  ],
  EXTERNAL_ERROR,
);

// The source of a relation can't change once it is created
export const relationUpdateBodySchema = z.discriminatedUnion(
  "external",
  [
    relationTargetSchema.options[0].extend({ updated: lastReadSchema }),
    relationTargetSchema.options[1].extend({ updated: lastReadSchema }),
  ],
  EXTERNAL_ERROR,
);

export type RelationTargetInput = z.infer<typeof relationTargetSchema>;

/**
 * Parse a relation request body, throwing a 400 when it is missing or invalid.
 */
export const parseRelationBody = async <T extends z.ZodType>(
  event: H3Event,
  schema: T,
): Promise<z.infer<T>> => {
  const body = await parseBody(event, schema);

  const data = body as RelationTargetInput;

  if (data.external) {
    const targetError = validateIdentifier(data.targetType, data.target);

    if (targetError) {
      throw createError({
        message: targetError,
        statusCode: 400,
      });
    }
  }

  return body;
};

/**
 * Resolve the collection in the route and its draft version.
 * Relations can only be changed in the draft version.
 */
export const getRelationDraftVersion = async (event: H3Event) => {
  const { collectionId, workspaceId } = await collectionContext(event);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  const version = await prisma.version.findFirst({
    where: { collectionId, published: false },
  });

  if (!version) {
    throw createError({
      message: "No draft version found",
      statusCode: 404,
    });
  }

  return { collectionId, version };
};

export type DraftRelation =
  | {
      external: false;
      relation: Prisma.InternalRelationGetPayload<object>;
    }
  | {
      external: true;
      relation: Prisma.ExternalRelationGetPayload<object>;
    };

/**
 * Find a relation of either kind in the draft version.
 * Throws a 404 if it isn't part of the draft.
 *
 * Pass the transaction client when changing it, after lockDraftVersion.
 */
export const findDraftRelation = async (
  versionId: number,
  relationid: string,
  db: Prisma.TransactionClient = prisma,
): Promise<DraftRelation> => {
  const where = { id: relationid, versionId };

  const internalRelation = await db.internalRelation.findFirst({ where });

  if (internalRelation) {
    return { external: false, relation: internalRelation };
  }

  const externalRelation = await db.externalRelation.findFirst({ where });

  if (externalRelation) {
    return { external: true, relation: externalRelation };
  }

  throw createError({
    message: "Relations can only be changed in the draft version",
    statusCode: 404,
  });
};

/**
 * Get a resource in the draft version that can be the source of a new relation.
 */
export const getRelationSourceResource = async (
  versionId: number,
  source: string,
  db: Prisma.TransactionClient = prisma,
) => {
  const sourceResource = await db.resource.findFirst({
    where: { id: source, versionId },
  });

  if (!sourceResource) {
    throw createError({
      message: "Source resource not found",
      statusCode: 404,
    });
  }

  // Resources without an action are left over from an old version
  if (!sourceResource.action || sourceResource.action === "delete") {
    throw createError({
      message: "Source resource cannot accept relations",
      statusCode: 400,
    });
  }

  return sourceResource;
};

/**
 * Get a resource in the draft version that can be the target of a relation
 * from `sourceId`.
 */
export const getRelationTargetResource = async (
  versionId: number,
  sourceId: string,
  target: string,
  db: Prisma.TransactionClient = prisma,
) => {
  if (target === sourceId) {
    throw createError({
      message: "Cannot create a relation to itself",
      statusCode: 400,
    });
  }

  const targetResource = await db.resource.findFirst({
    where: { id: target, versionId },
  });

  if (!targetResource) {
    throw createError({
      message: "Target resource not found",
      statusCode: 404,
    });
  }

  if (targetResource.action === "delete") {
    throw createError({
      message: "Target resource is marked for deletion",
      statusCode: 400,
    });
  }

  return targetResource;
};

/** A relation to the same outside identifier, however its target is spelled */
const findSameExternalRelation = async (
  tx: Prisma.TransactionClient,
  versionId: number,
  relation: {
    sourceId: string;
    target: string;
    targetType: string;
    type: string;
  },
  exceptId?: string,
) => {
  const { sourceId, targetType, type } = relation;

  const candidates = await tx.externalRelation.findMany({
    where: { sourceId, targetType, type, versionId },
  });

  const key = externalRelationKey(relation);
  const matches = candidates.filter(
    (candidate) =>
      candidate.id !== exceptId && externalRelationKey(candidate) === key,
  );

  // Prefer one that is still in the draft over one marked for deletion
  return matches.find(({ action }) => action !== "delete") ?? matches[0];
};

/**
 * Throw a 409 if the draft already has this relation, which
 * validateCollectionDraftVersion would refuse to publish. Between two
 * resources in the collection, the same type or its mirror in the other
 * direction counts too: B IsCitedBy A repeats A Cites B.
 *
 * Call it after lockDraftVersion. Pass `exceptId` when changing a relation.
 */
export const requireUniqueRelation = async (
  tx: Prisma.TransactionClient,
  versionId: number,
  relation: { sourceId: string; target: string; type: string } & (
    { external: false } | { external: true; targetType: string }
  ),
  exceptId?: string,
) => {
  const { external, sourceId, target, type } = relation;

  const select = { id: true, action: true };
  const notSelf = exceptId ? { id: { not: exceptId } } : {};

  const same = relation.external
    ? await findSameExternalRelation(tx, versionId, relation, exceptId)
    : await tx.internalRelation.findFirst({
        select,
        where: { ...notSelf, sourceId, targetId: target, type, versionId },
      });

  if (same) {
    throw createError({
      data: { relationId: same.id },
      message:
        same.action === "delete"
          ? "This relation is marked for deletion. Restore it instead."
          : "This relation already exists",
      statusCode: 409,
    });
  }

  if (external) return;

  const mirror = mirrorRelationType(type);

  const reversed = await tx.internalRelation.findMany({
    select,
    where: {
      ...notSelf,
      sourceId: target,
      targetId: sourceId,
      type: { in: mirror ? [type, mirror] : [type] },
      versionId,
    },
  });

  // One marked for deletion can be replaced by its reverse
  const conflict = reversed.find(({ action }) => action !== "delete");

  if (conflict) {
    throw createError({
      data: { relationId: conflict.id },
      message:
        "This relation already exists in the other direction between these resources",
      statusCode: 409,
    });
  }
};

/**
 * Create a relation of either kind in the draft version.
 * The caller has already checked the source resource and locked the draft.
 * Throws a 409 for a duplicate or mirrored relation.
 */
export const createDraftRelation = async (
  tx: Prisma.TransactionClient,
  versionId: number,
  sourceId: string,
  input: RelationTargetInput,
) => {
  if (input.external) {
    await requireUniqueRelation(tx, versionId, { ...input, sourceId });

    const externalRelation = await tx.externalRelation.create({
      data: {
        action: "create",
        resourceType: input.resourceType,
        sourceId,
        target: input.target,
        targetType: input.targetType,
        type: input.type,
        versionId,
      },
    });

    return externalRelation.id;
  }

  const targetResource = await getRelationTargetResource(
    versionId,
    sourceId,
    input.target,
    tx,
  );

  const sourceResource = await tx.resource.findUnique({
    where: { id: sourceId },
  });

  if (sourceResource?.originalResourceId === input.target) {
    throw createError({
      message: "Cannot create a cyclic relation",
      statusCode: 400,
    });
  }

  await requireUniqueRelation(tx, versionId, { ...input, sourceId });

  const internalRelation = await tx.internalRelation.create({
    data: {
      action: "create",
      resourceType: targetResource.resourceType,
      sourceId,
      targetId: input.target,
      type: input.type,
      versionId,
    },
  });

  return internalRelation.id;
};

const withOriginal = async (relation: AllRelationsItem) => ({
  ...relation,
  changes: (await relationChanges([relation])).get(relation.id) ?? [],
});

/**
 * Load a relation of either kind and shape it like the relations list.
 */
export const getRelationsItem = async (
  relationid: string,
): Promise<AllRelationsItem> => {
  const internalRelation = await prisma.internalRelation.findUnique({
    include: { source: true, target: true },
    where: { id: relationid },
  });

  if (internalRelation) {
    return withOriginal(formatInternalRelation(internalRelation));
  }

  const externalRelation = await prisma.externalRelation.findUnique({
    include: { source: true },
    where: { id: relationid },
  });

  if (externalRelation) {
    return withOriginal(formatExternalRelation(externalRelation));
  }

  throw createError({
    message: "Relation not found",
    statusCode: 404,
  });
};

export const formatInternalRelation = (
  relation: Prisma.InternalRelationGetPayload<{
    include: { source: true; target: true };
  }>,
): AllRelationsItem => ({
  id: relation.id,
  action: relation.action || null,
  external: false,
  originalRelationId: relation.originalRelationId || null,
  resourceType: relation.resourceType,
  source: relation.sourceId,
  sourceName: relation.source.title,
  sourceOriginalId: relation.source.originalResourceId,
  sourceVersionLabel: relation.source.versionLabel,
  target: relation.targetId,
  targetName: relation.target.title || null,
  targetOriginalId: relation.target.originalResourceId || null,
  targetType: null,
  targetVersionLabel: relation.target.versionLabel || null,
  type: relation.type,
  updated: relation.updated.toISOString(),
});

export const formatExternalRelation = (
  relation: Prisma.ExternalRelationGetPayload<{ include: { source: true } }>,
): AllRelationsItem => ({
  id: relation.id,
  action: relation.action || null,
  external: true,
  originalRelationId: relation.originalRelationId || null,
  resourceType: relation.resourceType,
  source: relation.sourceId,
  sourceName: relation.source.title,
  sourceOriginalId: relation.source.originalResourceId,
  sourceVersionLabel: relation.source.versionLabel,
  target: relation.target,
  targetType: relation.targetType,
  type: relation.type,
  updated: relation.updated.toISOString(),
});

/**
 * Whether a cloned relation differs from the relation it was cloned from.
 * Draft resources are copies, so an internal target is unchanged only if it
 * is the copy of the original relation's target.
 */
export const draftRelationChanged = async (
  draft: DraftRelation,
  db: Prisma.TransactionClient = prisma,
) => {
  if (!draft.relation.originalRelationId) {
    return true;
  }

  if (draft.external) {
    const original = await db.externalRelation.findUnique({
      where: { id: draft.relation.originalRelationId },
    });

    if (!original) {
      throw createError({
        message: "Original relation not found",
        statusCode: 404,
      });
    }

    return (
      original.resourceType !== draft.relation.resourceType ||
      original.target !== draft.relation.target ||
      original.targetType !== draft.relation.targetType ||
      original.type !== draft.relation.type
    );
  }

  const original = await db.internalRelation.findUnique({
    where: { id: draft.relation.originalRelationId },
  });

  if (!original) {
    throw createError({
      message: "Original relation not found",
      statusCode: 404,
    });
  }

  const target = await db.resource.findUnique({
    where: { id: draft.relation.targetId },
  });

  return (
    target?.originalResourceId !== original.targetId ||
    original.type !== draft.relation.type
  );
};
