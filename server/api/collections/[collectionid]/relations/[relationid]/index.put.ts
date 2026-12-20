/**
 * Update a relation in the draft version. The target can move between a
 * resource in this collection and an outside identifier: the relation is
 * then replaced by one of the other kind (a new relation is deleted, a
 * relation carried over from a published version is marked for deletion).
 */
export default defineEventHandler(async (event) => {
  const { agent } = await requireUserOrAgent(event);

  const { updated: lastRead, ...body } = await parseRelationBody(
    event,
    relationUpdateBodySchema,
  );

  await collectionMinEditorPermission(event);

  const { relationid } = event.context.params as { relationid: string };

  const { collectionId, version } = await getRelationDraftVersion(event);

  const where = { id: relationid };

  const savedId = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);

    const draft = await findDraftRelation(version.id, relationid, tx);

    requireLastRead(agent, lastRead, draft.relation.updated);

    if (draft.relation.action === "delete") {
      throw createError({
        message:
          "Relation is marked for deletion. Restore the relation to edit it",
        statusCode: 400,
      });
    }

    if (
      body.external &&
      !(draft.external && draft.relation.targetType === body.targetType)
    ) {
      requireUsableIdentifierType(body.targetType);
    }

    const { originalRelationId, sourceId } = draft.relation;

    if (draft.external !== body.external) {
      // The target moved in or out of the collection: replace the relation
      if (originalRelationId) {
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
    }

    if (body.external) {
      await requireUniqueRelation(
        tx,
        version.id,
        { ...body, sourceId },
        relationid,
      );

      await tx.externalRelation.update({
        data: {
          resourceType: body.resourceType,
          target: body.target,
          targetType: body.targetType,
          type: body.type,
        },
        where,
      });
    } else {
      const targetResource = await getRelationTargetResource(
        version.id,
        sourceId,
        body.target,
        tx,
      );

      await requireUniqueRelation(
        tx,
        version.id,
        { ...body, sourceId },
        relationid,
      );

      await tx.internalRelation.update({
        data: {
          resourceType: targetResource.resourceType,
          targetId: body.target,
          type: body.type,
        },
        where,
      });
    }

    // A relation carried over from a published version is an update only if
    // it now differs from the original
    if (originalRelationId) {
      const saved = await findDraftRelation(version.id, relationid, tx);

      const data = {
        action: (await draftRelationChanged(saved, tx)) ? "update" : "clone",
      };

      if (saved.external) {
        await tx.externalRelation.update({ data, where });
      } else {
        await tx.internalRelation.update({ data, where });
      }
    }

    await logActivity(tx, event, {
      action: "relation.update",
      collectionId,
      summary: body.type,
      targetId: relationid,
      versionId: version.id,
    });

    return relationid;
  });

  await touchCollection(collectionId);

  const replaced = savedId !== relationid;

  return {
    data: await getRelationsItem(savedId),
    message: replaced ? "Relation replaced" : "Relation updated",
    replacedRelationId: replaced ? relationid : null,
    statusCode: 200,
  };
});
