export default defineEventHandler(async (event) => {
  const { agent } = await requireUserOrAgent(event);
  await collectionMinEditorPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const body = await parseBody(event, resourceCreateBodySchema);

  requireValidIdentifier(body.identifierType, body.identifier);
  requireUsableIdentifierType(body.identifierType);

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
    where: { collectionId, published: false },
  });

  // if there is no version return an error
  if (!version) {
    throw createError({
      statusCode: 404,
      statusMessage: "No draft version found",
    });
  }

  // Add the resource to the collection version
  const created = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);

    return createDraftResource(tx, event, {
      anyVersionLabel: !!agent,
      collectionId,
      resource: body,
      versionId: version.id,
    });
  });

  await touchCollection(collectionId);

  return {
    resourceId: created.id,
    statusCode: 201,
    updated: created.updated,
  };
});
