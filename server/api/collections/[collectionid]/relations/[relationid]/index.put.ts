/**
 * Update a relation in the draft version. The target can move between a
 * resource in this collection and an outside identifier: the relation is
 * then replaced by one of the other kind (a new relation is deleted, a
 * relation carried over from a published version is marked for deletion).
 */
export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);

  const body = await parseRelationBody(event, relationUpdateBodySchema);

  await collectionMinEditorPermission(event);

  const { relationid } = event.context.params as { relationid: string };

  const { collectionId, version } = await getRelationDraftVersion(event);

  const draft = await findDraftRelation(version.id, relationid);

  if (draft.relation.action === "delete") {
    throw createError({
      message:
        "Relation is marked for deletion. Restore the relation to edit it",
      statusCode: 400,
    });
  }

  const { sourceId } = draft.relation;

  if (draft.external !== body.external) {
    // The target moved in or out of the collection: replace the relation
    const newRelationId = await prisma.$transaction(async (tx) => {
      await lockDraftVersion(tx, version.id);

      if (draft.relation.originalRelationId) {
        const data = { action: "delete" };
        const where = { id: relationid };

        if (draft.external) {
          await tx.externalRelation.update({ data, where });
        } else {
          await tx.internalRelation.update({ data, where });
        }
      } else if (draft.external) {
        await tx.externalRelation.delete({ where: { id: relationid } });
      } else {
        await tx.internalRelation.delete({ where: { id: relationid } });
      }

      const id = await createDraftRelation(tx, version.id, sourceId, body);

      // The old relation may still be listed, marked for deletion
      await logActivity(tx, event, {
        action: "relation.delete",
        collectionId,
        summary: draft.relation.type,
        targetId: relationid,
        versionId: version.id,
      });

      await logActivity(tx, event, {
        action: "relation.create",
        collectionId,
        summary: body.type,
        targetId: id,
        versionId: version.id,
      });

      return id;
    });

    await touchCollection(collectionId);

    return {
      data: await getRelationsItem(newRelationId),
      message: "Relation replaced",
      replacedRelationId: relationid,
      statusCode: 200,
    };
  }

  await prisma.$transaction(async (tx) => {
    if (body.external) {
      await tx.externalRelation.update({
        data: {
          resourceType: body.resourceType,
          target: body.target,
          targetType: body.targetType,
          type: body.type,
        },
        where: { id: relationid },
      });
    } else {
      const targetResource = await getRelationTargetResource(
        version.id,
        sourceId,
        body.target,
      );

      await tx.internalRelation.update({
        data: {
          resourceType: targetResource.resourceType,
          targetId: body.target,
          type: body.type,
        },
        where: { id: relationid },
      });
    }

    await logActivity(tx, event, {
      action: "relation.update",
      collectionId,
      summary: body.type,
      targetId: relationid,
      versionId: version.id,
    });
  });

  // A relation carried over from a published version is an update only if
  // it now differs from the original
  if (draft.relation.originalRelationId) {
    const updated = await findDraftRelation(version.id, relationid);
    const action = (await draftRelationChanged(updated)) ? "update" : "clone";

    if (updated.external) {
      await prisma.externalRelation.update({
        data: { action },
        where: { id: relationid },
      });
    } else {
      await prisma.internalRelation.update({
        data: { action },
        where: { id: relationid },
      });
    }
  }

  await touchCollection(collectionId);

  return {
    data: await getRelationsItem(relationid),
    message: "Relation updated",
    replacedRelationId: null,
    statusCode: 200,
  };
});
