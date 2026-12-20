export default defineEventHandler(async (event) => {
  const { agent } = await requireUserOrAgent(event);

  const body = await parseBody(event, resourceUpdateBodySchema);

  requireValidIdentifier(body.identifierType, body.identifier);

  await collectionMinEditorPermission(event);

  const { resourceid } = event.context.params as { resourceid: string };
  const { collectionId } = await collectionContext(event);

  const version = await prisma.version.findFirst({
    select: { id: true },
    where: { collectionId, published: false },
  });

  // if there is no version return an error
  if (!version) {
    throw createError({
      statusCode: 404,
      statusMessage: "No draft version found",
    });
  }

  const {
    title,
    description,
    identifier,
    identifierType,
    resourceSubType,
    resourceType,
    versionLabel,
  } = body;

  const { updated } = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);

    const resource = await tx.resource.findUnique({
      where: { id: resourceid, versionId: version.id },
    });

    if (!resource) {
      throw createError({
        statusCode: 404,
        statusMessage: "Resource not found",
      });
    }

    requireLastRead(agent, body.updated, resource.updated);

    // Edits to a resource marked for deletion would vanish at publish
    if (resource.action === "delete") {
      throw createError({
        statusCode: 400,
        statusMessage:
          "Resource is marked for deletion. Restore the resource to edit it",
      });
    }

    const identifierChanged =
      identifier !== resource.identifier ||
      identifierType !== resource.identifierType;

    if (identifierType !== resource.identifierType) {
      requireUsableIdentifierType(identifierType);
    }

    // A resource carried over from a published version keeps the identifier
    // and version label it was published with. Changing them means creating a
    // new version of the resource instead.
    if (
      resource.action !== "create" &&
      (identifierChanged ||
        (versionLabel || null) !== (resource.versionLabel || null))
    ) {
      throw createError({
        statusCode: 400,
        statusMessage:
          "The identifier and version label of a published resource can't be changed. Create a new version instead.",
      });
    }

    // Only a new resource's identifier and version label can change
    if (resource.action === "create") {
      await requireUniqueResource(tx, version.id, body, {
        // A person may have added the same identifier twice on purpose
        anyVersionLabel: !!agent && identifierChanged,
        exceptId: resource.id,
      });
    }

    const saved = await tx.resource.update({
      data: {
        title,
        action: resource.action === "create" ? "create" : "update",
        description,
        identifier,
        identifierType,
        resourceSubType: resourceSubType || null,
        resourceType,
        versionLabel,
      },
      where: { id: resource.id },
    });

    await logActivity(tx, event, {
      action: "resource.update",
      collectionId,
      summary: title,
      targetId: resource.id,
      versionId: version.id,
    });

    return saved;
  });

  await touchCollection(collectionId);

  return {
    statusCode: 200,
    statusMessage: "Resource updated",
    updated,
  };
});
