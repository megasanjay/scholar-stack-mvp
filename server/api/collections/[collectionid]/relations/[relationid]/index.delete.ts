/**
 * Remove a relation from the draft version. A new relation is deleted; one
 * carried over from a published version is marked for deletion so it can be
 * restored.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await collectionMinEditorPermission(event);

  const { relationid } = event.context.params as { relationid: string };

  const { collectionId, version } = await getRelationDraftVersion(event);

  const draft = await findDraftRelation(version.id, relationid);

  const where = { id: relationid };

  if (draft.relation.originalRelationId) {
    const data = { action: "delete" };

    if (draft.external) {
      await prisma.externalRelation.update({ data, where });
    } else {
      await prisma.internalRelation.update({ data, where });
    }
  } else if (draft.external) {
    await prisma.externalRelation.delete({ where });
  } else {
    await prisma.internalRelation.delete({ where });
  }

  await touchCollection(collectionId);

  return {
    message: "Relation removed",
    statusCode: 204,
  };
});
