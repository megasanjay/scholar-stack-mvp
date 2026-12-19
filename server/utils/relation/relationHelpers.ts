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

/**
 * The target of a relation. `external: false` points at another resource in
 * this collection, `external: true` points at an identifier outside of it.
 * Internal relations take their resource type from the target resource.
 */
const relationTargetSchema = z.discriminatedUnion("external", [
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
]);

export const relationCreateBodySchema = z.discriminatedUnion("external", [
  relationTargetSchema.options[0].extend({ source: z.string().min(1) }),
  relationTargetSchema.options[1].extend({ source: z.string().min(1) }),
]);

// The source of a relation can't change once it is created
export const relationUpdateBodySchema = relationTargetSchema;

export type RelationTargetInput = z.infer<typeof relationTargetSchema>;

/**
 * Parse a relation request body, throwing a 400 when it is missing or invalid.
 */
export const parseRelationBody = async <T extends z.ZodType>(
  event: H3Event,
  schema: T,
): Promise<z.infer<T>> => {
  const body = await readBody(event);

  if (!body) {
    throw createError({
      message: "Missing required fields",
      statusCode: 400,
    });
  }

  const parsedBody = schema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      message: "The provided parameters are invalid",
      statusCode: 400,
    });
  }

  const data = parsedBody.data as RelationTargetInput;

  if (data.external) {
    const targetError = validateIdentifier(data.targetType, data.target);

    if (targetError) {
      throw createError({
        message: targetError,
        statusCode: 400,
      });
    }
  }

  return parsedBody.data;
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
 */
export const findDraftRelation = async (
  versionId: number,
  relationid: string,
): Promise<DraftRelation> => {
  const [internalRelation, externalRelation] = await Promise.all([
    prisma.internalRelation.findFirst({
      where: { id: relationid, versionId },
    }),
    prisma.externalRelation.findFirst({
      where: { id: relationid, versionId },
    }),
  ]);

  if (internalRelation) {
    return { external: false, relation: internalRelation };
  }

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
) => {
  const sourceResource = await prisma.resource.findFirst({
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
) => {
  if (target === sourceId) {
    throw createError({
      message: "Cannot create a relation to itself",
      statusCode: 400,
    });
  }

  const targetResource = await prisma.resource.findFirst({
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

const throwDuplicateRelation = (relation: {
  id: string;
  action: string | null;
}): never => {
  throw createError({
    data: { relationId: relation.id },
    message:
      relation.action === "delete"
        ? "This relation is marked for deletion. Restore it instead."
        : "This relation already exists",
    statusCode: 409,
  });
};

/**
 * Create a relation of either kind in the draft version.
 * The caller has already checked the source resource and locked the draft.
 * Throws a 409 for a duplicate, which validateCollectionDraftVersion would
 * refuse to publish.
 */
export const createDraftRelation = async (
  tx: Prisma.TransactionClient,
  versionId: number,
  sourceId: string,
  input: RelationTargetInput,
) => {
  if (input.external) {
    const duplicate = await tx.externalRelation.findFirst({
      select: { id: true, action: true },
      where: { sourceId, target: input.target, type: input.type, versionId },
    });

    if (duplicate) {
      throwDuplicateRelation(duplicate);
    }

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

  // Validation counts the same type in the other direction as a duplicate too
  const duplicate = await tx.internalRelation.findFirst({
    select: { id: true, action: true },
    where: {
      OR: [
        { sourceId, targetId: input.target },
        { sourceId: input.target, targetId: sourceId },
      ],
      type: input.type,
      versionId,
    },
  });

  if (duplicate) {
    throwDuplicateRelation(duplicate);
  }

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
    return formatInternalRelation(internalRelation);
  }

  const externalRelation = await prisma.externalRelation.findUnique({
    include: { source: true },
    where: { id: relationid },
  });

  if (externalRelation) {
    return formatExternalRelation(externalRelation);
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
});

/**
 * Whether a cloned relation differs from the relation it was cloned from.
 * Draft resources are copies, so an internal target is unchanged only if it
 * is the copy of the original relation's target.
 */
export const draftRelationChanged = async (draft: DraftRelation) => {
  if (!draft.relation.originalRelationId) {
    return true;
  }

  if (draft.external) {
    const original = await prisma.externalRelation.findUnique({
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

  const original = await prisma.internalRelation.findUnique({
    where: { id: draft.relation.originalRelationId },
  });

  if (!original) {
    throw createError({
      message: "Original relation not found",
      statusCode: 404,
    });
  }

  const target = await prisma.resource.findUnique({
    where: { id: draft.relation.targetId },
  });

  return (
    target?.originalResourceId !== original.targetId ||
    original.type !== draft.relation.type
  );
};
