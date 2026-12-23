import { z } from "zod";
import type { Prisma } from "#shared/generated/client";
import {
  resourceIdentifierOf,
  resourceLabelOf,
} from "../resource/requireUniqueResource";

/**
 * Check that a collection's draft can be published.
 *
 * To act on the result, lock the draft first and pass that transaction.
 * Otherwise the draft can change after it was checked.
 */
export default async function validateCollectionDraftVersion(
  collectionId: number,
  db: Prisma.TransactionClient = prisma,
) {
  // get the draft versions of the collection
  const versions = await db.version.findMany({
    include: {
      ExternalRelation: true,
      InternalRelation: true,
      Resource: true,
    },
    orderBy: { created: "desc" },
    where: { collectionId, published: false },
  });

  if (versions.length > 1) {
    throw createError({
      message: "There are multiple unpublished versions of this collection",
      statusCode: 500,
    });
  }

  const version = versions[0];

  if (!version) {
    throw createError({
      message: "There are no unpublished versions of this collection",
      statusCode: 404,
    });
  }

  const resources = version.Resource;

  const resourceSchema = z.object({
    title: z.string().min(1),
    description: z.string(),
    identifier: z.string().min(1),
    identifierType: z.string().min(1),
    resourceType: z.string().min(1),
  });

  const resourcesWithErrors = [];

  const identifiers = new Set<string>();

  // Create a map of resource IDs to titles for efficient lookups
  const resourcesMap = new Map(
    resources.map((resource) => [resource.id, resource]),
  );

  for (const resource of resources) {
    // validate the resource
    const parsedResource = resourceSchema.safeParse(resource);

    if (!parsedResource.success) {
      resourcesWithErrors.push({
        // zod 4 errors don't spread: copy the fields the publish page reads
        issues: parsedResource.error.issues,
        message: parsedResource.error.message,
        id: resource.id,
        title: resource.title,
      });
    }

    // The same comparison as when adding a resource, so an import can't bring
    // in two spellings of one identifier
    const identifier = JSON.stringify([
      resource.identifierType,
      resourceIdentifierOf(resource),
      resourceLabelOf(resource),
    ]);

    // Check if the resource identifier is unique
    if (identifiers.has(identifier)) {
      resourcesWithErrors.push({
        id: resource.id,
        title: resource.title,
        message: "Identifier is not unique",
      });
    }

    identifiers.add(identifier);
  }

  // Publishing removes relations marked for deletion, so they can't conflict
  // Check if there are any relations with the same source and target
  const internalRelations = version.InternalRelation.filter(
    (relation) => relation.action !== "delete",
  );

  for (const relation of internalRelations) {
    if (relation.sourceId === relation.targetId) {
      const resource = resourcesMap.get(relation.sourceId);

      resourcesWithErrors.push({
        id: resource?.id,
        title: resource?.title || "Unknown resource",
        message: "Relation has the same source and target",
      });
    }
  }

  // Check for duplicate relations
  const seenRelations = new Set<string>();

  // Check internal relations
  for (const relation of internalRelations) {
    const relationKey = `${relation.sourceId}:${relation.targetId}:${relation.type}`;

    if (seenRelations.has(relationKey)) {
      const resource = resourcesMap.get(relation.sourceId);

      resourcesWithErrors.push({
        id: resource?.id,
        title: resource?.title || "Unknown resource",
        message:
          "Duplicate relation found with same source, target, and relation type",
      });
    }

    seenRelations.add(relationKey);

    // check the flipped relation as well just in case
    const flippedRelationKey = `${relation.targetId}:${relation.sourceId}:${relation.type}`;

    if (seenRelations.has(flippedRelationKey)) {
      const resource = resourcesMap.get(relation.targetId);

      resourcesWithErrors.push({
        id: resource?.id,
        title: resource?.title || "Unknown resource",
        message:
          "Duplicate relation found with same source, target, and relation type",
      });
    }

    seenRelations.add(flippedRelationKey);
  }

  // clear the seen relations
  seenRelations.clear();

  // Check external relations
  const externalRelations = version.ExternalRelation.filter(
    (relation) => relation.action !== "delete",
  );

  for (const relation of externalRelations) {
    const relationKey = `${relation.sourceId}:${relation.target}:${relation.type}`;

    if (seenRelations.has(relationKey)) {
      const resource = resourcesMap.get(relation.sourceId);

      resourcesWithErrors.push({
        id: resource?.id,
        title: resource?.title || "Unknown resource",
        message:
          "Duplicate relation found with same source, target, and relation type",
      });
    }

    seenRelations.add(relationKey);
  }

  // If any relation type is IsNewVersionOf, IsPreviousVersionOf or IsVersionOf, check if the version label is provided for both the source and target for internal relations and source for external relations

  for (const relation of internalRelations) {
    if (
      relation.type === "IsNewVersionOf" ||
      relation.type === "IsPreviousVersionOf" ||
      relation.type === "IsVersionOf"
    ) {
      const sourceResource = resourcesMap.get(relation.sourceId);

      if (!sourceResource?.versionLabel) {
        resourcesWithErrors.push({
          id: sourceResource?.id,
          title: sourceResource?.title || "Unknown resource",
          message:
            "If a relation of `Is New Version Of`, `Is Previous Version Of` or `Is Version Of` is provided, then a `Version` must be provided for both the source and target resources",
        });
      }

      const targetResource = resourcesMap.get(relation.targetId);

      if (!targetResource?.versionLabel) {
        resourcesWithErrors.push({
          id: targetResource?.id,
          title: targetResource?.title || "Unknown resource",
          message:
            "If a relation of `Is New Version Of`, `Is Previous Version Of` or `Is Version Of` is provided, then a `Version` must be provided for both the source and target resources",
        });
      }
    }
  }

  for (const relation of externalRelations) {
    if (
      relation.type === "IsNewVersionOf" ||
      relation.type === "IsPreviousVersionOf" ||
      relation.type === "IsVersionOf"
    ) {
      const sourceResource = resourcesMap.get(relation.sourceId);

      if (!sourceResource?.versionLabel) {
        resourcesWithErrors.push({
          id: sourceResource?.id,
          title: sourceResource?.title || "Unknown resource",
          message:
            "If a relation of `Is New Version Of`, `Is Previous Version Of` or `Is Version Of` is provided, then a `Version` must be provided for the source resource",
        });
      }
    }
  }

  const relationKeys = new Set(
    internalRelations.map(
      ({ sourceId, targetId, type }) => `${sourceId}:${targetId}:${type}`,
    ),
  );

  // Check internal relations for mirror relations
  for (const relation of internalRelations) {
    const mirrorType = mirrorRelationType(relation.type);

    if (mirrorType) {
      if (relation.sourceId === relation.targetId) {
        continue;
      }

      const sourceResource = resourcesMap.get(relation.sourceId);

      if (
        relationKeys.has(
          `${relation.targetId}:${relation.sourceId}:${mirrorType}`,
        )
      ) {
        resourcesWithErrors.push({
          id: sourceResource?.id,
          title: sourceResource?.title || "Unknown resource",
          message: "Mirror relation found",
        });
      }
    }
  }

  if (resourcesWithErrors.length > 0) {
    return {
      errors: resourcesWithErrors,
      valid: false,
    };
  }

  return {
    valid: true,
  };
}
