export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinEditorPermission(event);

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

  const draftVersion = await prisma.version.findFirst({
    where: {
      collectionId,
      published: false,
    },
  });

  if (!draftVersion) {
    throw createError({
      statusCode: 404,
      statusMessage: "Draft version not found",
    });
  }

  // Check if the resource exists in the draft version
  const resource = await prisma.resource.findUnique({
    where: { id: resourceid, versionId: draftVersion.id },
  });

  if (!resource) {
    throw createError({
      statusCode: 404,
      statusMessage: "Resource not found",
    });
  }

  // If the resource is new, we can delete it
  if (resource.action === "create") {
    await prisma.$transaction(async (tx) => {
      await tx.resource.delete({
        where: { id: resourceid },
      });

      await logActivity(tx, event, {
        action: "resource.delete",
        collectionId,
        summary: resource.title,
        targetId: resourceid,
        versionId: draftVersion.id,
      });
    });

    await touchCollection(collectionId);

    return {
      statusCode: 200,
      statusMessage: "Resource removed",
    };
  }

  // Mark the resource as deleted
  await prisma.$transaction(async (tx) => {
    await tx.resource.update({
      data: {
        action: "delete",
      },
      where: { id: resourceid },
    });

    await logActivity(tx, event, {
      action: "resource.delete",
      collectionId,
      summary: resource.title,
      targetId: resourceid,
      versionId: draftVersion.id,
    });
  });

  await touchCollection(collectionId);

  return {
    statusCode: 200,
    statusMessage: "Resource removed",
  };
});
