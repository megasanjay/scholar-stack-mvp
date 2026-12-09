export default defineEventHandler(async (event) => {
  await requireUserSession(event);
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

  // get the draft version of the collection.
  const version = await prisma.version.findFirst({
    include: {
      InternalRelation: true,
    },
    where: { collectionId, published: false },
  });

  if (!version) {
    throw createError({
      message: "No version found",
      statusCode: 404,
    });
  }

  // Check if the relation is part of the draft version
  const relation = version?.InternalRelation.find((r) => r.id === relationid);

  if (!relation) {
    throw createError({
      message: "Relations can only be removed from draft version",
      statusCode: 404,
    });
  }

  // Delete the relation
  if (!relation.originalRelationId) {
    await prisma.internalRelation.delete({
      where: { id: relationid },
    });
  } else {
    await prisma.internalRelation.update({
      data: {
        action: "delete",
      },
      where: { id: relationid },
    });
  }

  await touchCollection(collectionId);

  return {
    message: "Relation removed",
    statusCode: 204,
  };
});
