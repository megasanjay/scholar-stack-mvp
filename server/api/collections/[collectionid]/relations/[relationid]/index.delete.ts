/**
 * Remove a relation from the draft version. A new relation is deleted; one
 * carried over from a published version is marked for deletion so it can be
 * restored.
 */
export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinEditorPermission(event);

  const { relationid } = event.context.params as { relationid: string };

  const { collectionId, version } = await getRelationDraftVersion(event);

  const where = { id: relationid };

  await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);

    const draft = await findDraftRelation(version.id, relationid, tx);

    if (draft.relation.originalRelationId) {
      const data = { action: "delete" };

      if (draft.external) {
        await tx.externalRelation.update({ data, where });
      } else {
        await tx.internalRelation.update({ data, where });
      }
    } else if (draft.external) {
      await tx.externalRelation.delete({ where });
    } else {
      await tx.internalRelation.delete({ where });
    }

    await logActivity(tx, event, {
      action: "relation.delete",
      collectionId,
      summary: draft.relation.type,
      targetId: relationid,
      versionId: version.id,
    });
  });

  await touchCollection(collectionId);

  return {
    message: "Relation removed",
    statusCode: 204,
  };
});
