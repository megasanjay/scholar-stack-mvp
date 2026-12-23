import type { Prisma } from "#shared/generated/client";

/** What a collection is, and who or what it is about */
type Identity = Pick<
  Prisma.VersionUncheckedCreateInput,
  "subjectIdentifier" | "subjectIdentifierType" | "type"
>;

/**
 * Create a new unpublished draft version of a collection
 * @param collectionId - The id of the collection to create a new version for
 * @param tx - Pass the transaction client when called inside a transaction.
 * Without one, the draft is created in its own transaction.
 * @param identity - Type and subject for a collection with no versions yet.
 * Otherwise they are copied from the latest version.
 */
export default async function (
  collectionId: number,
  title: string,
  description: string,
  tx?: Prisma.TransactionClient,
  identity: Identity = {},
) {
  if (!tx) {
    return prisma.$transaction(
      (client) =>
        createDraft(collectionId, title, description, client, identity),
      { timeout: 30_000 },
    );
  }

  return createDraft(collectionId, title, description, tx, identity);
}

async function createDraft(
  collectionId: number,
  title: string,
  description: string,
  db: Prisma.TransactionClient,
  identity: Identity,
) {
  // get the latest version of the collection

  const latestVersion = await db.version.findFirst({
    include: {
      ExternalRelation: true,
      InternalRelation: true,
      Resource: true,
    },
    orderBy: { created: "desc" },
    where: { collectionId },
  });

  if (!latestVersion) {
    const draftVersion = await db.version.create({
      data: {
        ...identity,
        name: "Draft",
        changelog: "",
        collectionId,
        collectionTitle: title,
        collectionDescription: description,
      },
    });

    return {
      statusCode: 201,
      version: draftVersion,
    };
  }

  // if the latest version is published clone it into a draft version
  if (latestVersion.published) {
    // Check for other unpublished versions - sanity check
    const unpublishedVersions = await db.version.findMany({
      where: {
        collectionId,
        published: false,
      },
    });

    if (unpublishedVersions.length > 0) {
      throw createError({
        statusCode: 422,
        statusMessage:
          "There are multiple unpublished versions of this collection",
      });
    }

    const draftVersion = await db.version.create({
      data: {
        name: "Draft",
        changelog: "",
        collectionId,
        creators: latestVersion.creators || "[]",
        collectionTitle: title,
        collectionDescription: description,
        education: latestVersion.education || [],
        endDate: latestVersion.endDate,
        endDatePrecision: latestVersion.endDatePrecision,
        fundingReferences: latestVersion.fundingReferences || "[]",
        keywords: latestVersion.keywords,
        license: latestVersion.license,
        positions: latestVersion.positions || [],
        startDate: latestVersion.startDate,
        startDatePrecision: latestVersion.startDatePrecision,
        subjectIdentifier: latestVersion.subjectIdentifier,
        subjectIdentifierType: latestVersion.subjectIdentifierType,
        type: latestVersion.type,
        websiteUrl: latestVersion.websiteUrl,
      },
    });

    // Get all the resources in the latest version
    const originalResources = latestVersion.Resource;

    // Clone the resources
    await db.resource.createMany({
      data: originalResources.map((resource) => {
        return {
          title: resource.title,
          action: "clone",
          canonicalId: resource.canonicalId,
          description: resource.description,
          identifier: resource.identifier,
          identifierType: resource.identifierType,
          lineageId: resource.lineageId,
          originalResourceId: resource.id,
          resourceSubType: resource.resourceSubType,
          resourceType: resource.resourceType,
          versionId: draftVersion.id,
          versionLabel: resource.versionLabel,
        };
      }),
    });

    // Get all the resources in the latest version
    const clonedResources = await db.resource.findMany({
      where: {
        versionId: draftVersion.id,
      },
    });

    // Create a resource map for the ids of the original and cloned resources
    const resourceMap: Record<string, string> = {};

    for (const resource of originalResources) {
      const clonedResourceId = clonedResources.find(
        (clonedResource) => clonedResource.originalResourceId === resource.id,
      )?.id;

      if (!clonedResourceId) {
        throw createError({
          statusCode: 500,
          statusMessage: "Error cloning resources",
        });
      }

      resourceMap[resource.id] = clonedResourceId;
    }

    const getClonedResourceId = (resourceId: string) => {
      const clonedResourceId = resourceMap[resourceId];

      if (!clonedResourceId) {
        throw createError({
          statusCode: 500,
          statusMessage: "Error cloning relations",
        });
      }

      return clonedResourceId;
    };

    // Get all the external relations in the latest version
    const originalExternalRelations = latestVersion.ExternalRelation;

    // Clone the external relations
    await db.externalRelation.createMany({
      data: originalExternalRelations.map((externalRelation) => {
        return {
          action: "clone",
          originalRelationId: externalRelation.id,
          resourceType: externalRelation.resourceType,
          sourceId: getClonedResourceId(externalRelation.sourceId),
          target: externalRelation.target,
          targetType: externalRelation.targetType,
          type: externalRelation.type,
          versionId: draftVersion.id,
        };
      }),
    });

    // Get all the internal relations in the latest version
    const originalInternalRelations = latestVersion.InternalRelation;

    // Clone the internal relations
    await db.internalRelation.createMany({
      data: originalInternalRelations.map((internalRelation) => {
        return {
          action: "clone",
          originalRelationId: internalRelation.id,
          resourceType: internalRelation.resourceType,
          sourceId: getClonedResourceId(internalRelation.sourceId),
          targetId: getClonedResourceId(internalRelation.targetId),
          type: internalRelation.type,
          versionId: draftVersion.id,
        };
      }),
    });

    return {
      statusCode: 201,
      version: draftVersion,
    };
  }

  // if there is a draft version, return it
  return {
    statusCode: 200,
    version: latestVersion,
  };
}
