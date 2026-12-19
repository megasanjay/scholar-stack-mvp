/**
 * Restore a relation that was marked for deletion.
 * Only relations carried over from a published version can be restored.
 */
export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinEditorPermission(event);

  const { relationid } = event.context.params as { relationid: string };

  const { collectionId, version } = await getRelationDraftVersion(event);

  const where = { id: relationid };

  const updatedAction = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);

    const draft = await findDraftRelation(version.id, relationid, tx);

    if (draft.relation.action !== "delete") {
      throw createError({
        message: "Relation is not deleted",
        statusCode: 400,
      });
    }

    if (!draft.relation.originalRelationId) {
      throw createError({
        message: "Relation is not a clone",
        statusCode: 404,
      });
    }

    const action = (await draftRelationChanged(draft, tx)) ? "update" : "clone";

    const data = { action };

    if (draft.external) {
      await tx.externalRelation.update({ data, where });
    } else {
      await tx.internalRelation.update({ data, where });
    }

    await logActivity(tx, event, {
      action: "relation.restore",
      collectionId,
      summary: draft.relation.type,
      targetId: relationid,
      versionId: version.id,
    });

    return action;
  });

  await touchCollection(collectionId);

  return {
    message: "Relation updated",
    statusCode: 200,
    updatedAction,
  };
});
