import { createId } from "@paralleldrive/cuid2";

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

  const {
    title,
    description,
    identifier,
    identifierType,
    resourceSubType,
    resourceType,
    versionLabel,
  } = body;

  // A new resource starts its own canonical lineage: canonicalId = its own id
  const resourceId = createId();

  // Add the resource to the collection version
  const { updated } = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);
    await requireUniqueResource(tx, version.id, body, {
      anyVersionLabel: !!agent,
    });

    const created = await tx.resource.create({
      data: {
        id: resourceId,
        title,
        action: "create",
        canonicalId: resourceId,
        description,
        identifier,
        identifierType,
        resourceSubType: resourceSubType || null,
        resourceType,
        versionId: version.id,
        versionLabel: versionLabel || null,
      },
    });

    await logActivity(tx, event, {
      action: "resource.create",
      collectionId,
      summary: title,
      targetId: resourceId,
      versionId: version.id,
    });

    return created;
  });

  await touchCollection(collectionId);

  return {
    resourceId,
    statusCode: 201,
    updated,
  };
});
