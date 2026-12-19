/**
 * Restore a resource that was marked for deletion in the draft version.
 * Only resources carried over from a published version are marked; new ones
 * are deleted outright, so there is nothing to restore for them.
 */
export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinEditorPermission(event);

  const { resourceid } = event.context.params as { resourceid: string };

  const { collectionId } = await collectionContext(event);

  const draftVersion = await prisma.version.findFirst({
    select: { id: true },
    where: { collectionId, published: false },
  });

  if (!draftVersion) {
    throw createError({
      statusCode: 404,
      statusMessage: "Draft version not found",
    });
  }

  const { action, updated } = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, draftVersion.id);

    const resource = await tx.resource.findUnique({
      include: { originalResource: true },
      where: { id: resourceid, versionId: draftVersion.id },
    });

    if (!resource) {
      throw createError({
        statusCode: 404,
        statusMessage: "Resource not found",
      });
    }

    if (resource.action !== "delete") {
      throw createError({
        statusCode: 400,
        statusMessage: "Resource is not marked for deletion",
      });
    }

    // Back to "clone" if it still matches the published resource, so restoring
    // doesn't count as a change
    const original = resource.originalResource;

    const unchanged =
      !!original &&
      original.title === resource.title &&
      original.description === resource.description &&
      original.identifier === resource.identifier &&
      original.identifierType === resource.identifierType &&
      original.resourceType === resource.resourceType &&
      (original.resourceSubType || null) ===
        (resource.resourceSubType || null) &&
      (original.versionLabel || null) === (resource.versionLabel || null);

    const action = unchanged ? "clone" : "update";

    const saved = await tx.resource.update({
      data: { action },
      where: { id: resource.id },
    });

    await logActivity(tx, event, {
      action: "resource.restore",
      collectionId,
      summary: resource.title,
      targetId: resource.id,
      versionId: draftVersion.id,
    });

    return { action, updated: saved.updated };
  });

  await touchCollection(collectionId);

  return {
    action,
    statusCode: 200,
    statusMessage: "Resource restored",
    updated,
  };
});
