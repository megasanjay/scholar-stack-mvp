import { z } from "zod";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  const bodySchema = z
    .object({
      target: z.string(),
      type: z.string(),
    })
    .strict();

  const body = await readBody(event);

  // Check if the body is present
  if (!body) {
    throw createError({
      message: "Missing required fields",
      statusCode: 400,
    });
  }

  // Check if the body is valid
  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      message: "The provided parameters are invalid",
      statusCode: 400,
    });
  }

  await collectionMinEditorPermission(event);

  const { collectionid, relationid } = event.context.params as {
    collectionid: string;
    relationid: string;
  };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  // get the latest draft version of the collection.
  const version = await prisma.version.findFirst({
    where: { collectionId, published: false },
  });

  if (!version) {
    throw createError({
      message: "No draft version found",
      statusCode: 404,
    });
  }

  // Check if the relation is part of the draft version
  const relation = await prisma.internalRelation.findFirst({
    where: {
      id: relationid,
      versionId: version.id,
    },
  });

  if (!relation) {
    throw createError({
      message: "Relations can only be edited in the draft version",
      statusCode: 404,
    });
  }

  // Check if the relation has the 'deleted' action
  if (relation.action === "delete") {
    throw createError({
      message:
        "Relation is marked for deletion. Restore the relation to edit it",
      statusCode: 400,
    });
  }

  const { target, type } = parsedBody.data;

  if (target === relation.sourceId) {
    throw createError({
      message: "Cannot create a relation to itself",
      statusCode: 400,
    });
  }

  // Check if the target resource exists and is part of the draft version of the collection
  const targetResource = await prisma.resource.findUnique({
    where: {
      id: target,
      versionId: version.id,
    },
  });

  if (!targetResource) {
    throw createError({
      message: "Target resource not found",
      statusCode: 404,
    });
  }

  if (relation.originalRelationId) {
    // This would mean the relation is a clone

    const originalRelation = await prisma.internalRelation.findUnique({
      where: { id: relation.originalRelationId },
    });

    if (!originalRelation) {
      throw createError({
        message: "Original relation not found",
        statusCode: 404,
      });
    }

    /**
     * * Check if the relation has changed
     * * If it has, add the update action
     * * If it hasn't, add the clone action
     */
    // The draft's resources are copies, so the target is unchanged only if
    // the chosen resource is the copy of the original relation's target
    const targetChanged =
      targetResource.originalResourceId !== originalRelation.targetId;

    const changed = targetChanged || originalRelation.type !== type;

    await prisma.internalRelation.update({
      data: {
        action: changed ? "update" : "clone",
        resourceType: targetResource.resourceType,
        targetId: target,
        type,
      },
      where: { id: relationid },
    });
  } else {
    // This would mean the relation is a new relation
    await prisma.internalRelation.update({
      data: {
        resourceType: targetResource.resourceType,
        targetId: target,
        type,
      },
      where: { id: relationid },
    });
  }

  await touchCollection(collectionId);

  // Get the updated relation to return to the frontend
  const updatedRelation = await prisma.internalRelation.findUnique({
    include: {
      source: true,
    },
    where: { id: relationid },
  });

  if (!updatedRelation) {
    throw createError({
      message: "Something went wrong",
      statusCode: 404,
    });
  }

  return {
    data: {
      id: updatedRelation!.id,
      action: updatedRelation!.action || null,
      external: false,
      originalRelationId: updatedRelation!.originalRelationId || null,
      resourceType: updatedRelation!.resourceType,
      source: updatedRelation!.sourceId,
      sourceName: updatedRelation.source?.title || "",
      sourceOriginalId: updatedRelation.source?.originalResourceId || "",
      sourceVersionLabel: updatedRelation.source?.versionLabel || "",
      target: updatedRelation!.targetId,
      target_type: null,
      type: updatedRelation!.type,
    },
    message: "Relation updated",
    statusCode: 200,
  };
});
