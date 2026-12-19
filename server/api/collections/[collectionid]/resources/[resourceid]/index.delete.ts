/**
 * Remove a resource from the draft version. A new resource is deleted; one
 * carried over from a published version is marked for deletion so it can be
 * restored.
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

  await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, draftVersion.id);

    // Check if the resource exists in the draft version
    const resource = await tx.resource.findUnique({
      where: { id: resourceid, versionId: draftVersion.id },
    });

    if (!resource) {
      throw createError({
        statusCode: 404,
        statusMessage: "Resource not found",
      });
    }

    const where = { id: resource.id };

    if (resource.action === "create") {
      await tx.resource.delete({ where });
    } else {
      await tx.resource.update({ data: { action: "delete" }, where });
    }

    await logActivity(tx, event, {
      action: "resource.delete",
      collectionId,
      summary: resource.title,
      targetId: resource.id,
      versionId: draftVersion.id,
    });
  });

  await touchCollection(collectionId);

  return {
    statusCode: 200,
    statusMessage: "Resource removed",
  };
});
