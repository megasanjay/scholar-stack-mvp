import { z } from "zod";
import { createId } from "@paralleldrive/cuid2";

const bodySchema = z
  .object({
    cloneRelations: z.boolean(),
    identifier: z.string().trim().min(1),
    identifierType: z.string().min(1),
    // Mark the current version for removal from the collection
    replaceCurrent: z.boolean(),
    versionLabel: z.string().trim().min(1).max(MAX_VERSION_LABEL_LENGTH),
  })
  .strict();

export default defineEventHandler(async (event) => {
  const { agent } = await requireUserOrAgent(event);
  await collectionMinEditorPermission(event);

  const body = await parseBody(event, bodySchema);

  requireValidIdentifier(body.identifierType, body.identifier);
  requireUsableIdentifierType(body.identifierType);

  const { collectionid, resourceid } = event.context.params as {
    collectionid: string;
    resourceid: string;
  };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      statusCode: 404,
      statusMessage: "Collection not found",
    });
  }

  // get the latest version of the collection
  const version = await prisma.version.findFirst({
    include: { Resource: true },
    where: { collectionId, published: false },
  });

  // if there is no version return an error
  if (!version) {
    throw createError({
      statusCode: 404,
      statusMessage: "No draft version found",
    });
  }

  // get the resource
  const resource = version.Resource.find((resource) => {
    return resource.id === resourceid;
  });

  // if there is no resource return an error
  if (!resource) {
    throw createError({
      statusCode: 404,
      statusMessage: "Resource not found",
    });
  }

  // if the resource is new return an error
  if (resource.action === "create") {
    throw createError({
      statusCode: 400,
      statusMessage: "Resource is new",
    });
  }

  // A resource marked for deletion can't get a new version
  if (resource.action === "delete") {
    throw createError({
      statusCode: 400,
      statusMessage: "Resource is marked for deletion",
    });
  }

  const {
    cloneRelations,
    identifier,
    identifierType,
    replaceCurrent,
    versionLabel,
  } = body;

  if (
    identifierType === resource.identifierType &&
    identifier === resource.identifier
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: "A new version needs a different identifier",
    });
  }

  if (versionLabel === resource.versionLabel) {
    throw createError({
      statusCode: 400,
      statusMessage: "A new version needs a different version label",
    });
  }

  // The new version starts its own canonical lineage: canonicalId = its own id
  const newResourceId = createId();

  // Create the resource and its relations together so a failure leaves nothing half made
  const newResource = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);
    await requireUniqueResource(tx, version.id, body, {
      anyVersionLabel: !!agent,
    });

    // Read again under the lock: it may have been edited or removed since
    const current = await tx.resource.findFirst({
      where: { id: resource.id, action: { not: "delete" } },
    });

    if (!current) {
      throw createError({
        statusCode: 409,
        statusMessage: "This resource was just removed from the draft",
      });
    }

    // Relations this resource points to, skipping any marked for deletion.
    // Relations other resources point to this one stay on the current version.
    const notDeleted = {
      OR: [{ action: null }, { action: { not: "delete" } }],
    };
    const relationsToCopy = {
      ...notDeleted,
      sourceId: current.id,
      versionId: version.id,
    };

    const internalRelations = cloneRelations
      ? await tx.internalRelation.findMany({
          // Publishing removes a deleted resource along with its relations, so
          // a copy pointing to one would be lost
          where: { ...relationsToCopy, target: notDeleted },
        })
      : [];

    const externalRelations = cloneRelations
      ? await tx.externalRelation.findMany({ where: relationsToCopy })
      : [];

    const created = await tx.resource.create({
      data: {
        id: newResourceId,
        title: current.title,
        action: "create",
        canonicalId: newResourceId,
        description: current.description,
        identifier,
        identifierType,
        lineageId: current.canonicalId,
        resourceSubType: current.resourceSubType,
        resourceType: current.resourceType,
        versionId: version.id,
        versionLabel,
      },
    });

    if (internalRelations.length > 0) {
      await tx.internalRelation.createMany({
        data: internalRelations.map((relation) => ({
          action: "create",
          originalRelationId: null,
          resourceType: relation.resourceType,
          sourceId: created.id,
          targetId: relation.targetId,
          type: relation.type,
          versionId: version.id,
        })),
      });
    }

    if (externalRelations.length > 0) {
      await tx.externalRelation.createMany({
        data: externalRelations.map((relation) => ({
          action: "create",
          originalRelationId: null,
          resourceType: relation.resourceType,
          sourceId: created.id,
          target: relation.target,
          targetType: relation.targetType,
          type: relation.type,
          versionId: version.id,
        })),
      });
    }

    // The current version is carried over from a published version (new
    // resources are rejected above), so it is marked for deletion rather
    // than removed. Relations pointing to it are left as they are.
    if (replaceCurrent) {
      await tx.resource.update({
        data: { action: "delete" },
        where: { id: resource.id },
      });
    }

    await logActivity(tx, event, {
      action: "resource.newVersion",
      collectionId,
      summary: `${created.title} (${versionLabel})`,
      targetId: created.id,
      versionId: version.id,
    });

    // The replaced resource shows up in the draft as a change of its own
    if (replaceCurrent) {
      await logActivity(tx, event, {
        action: "resource.delete",
        collectionId,
        summary: current.title,
        targetId: resource.id,
        versionId: version.id,
      });
    }

    return created;
  });

  await touchCollection(collectionId);

  return {
    resourceId: newResource.id,
    statusCode: 201,
    updated: newResource.updated,
  };
});
