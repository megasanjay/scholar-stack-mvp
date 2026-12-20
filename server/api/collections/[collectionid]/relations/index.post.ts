/**
 * Create a relation from a resource in this collection. The body's `external`
 * flag says whether the target is another resource in this collection
 * (`false`) or an identifier outside of it (`true`).
 */
export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);

  const body = await parseRelationBody(event, relationCreateBodySchema);

  if (body.external) {
    requireUsableIdentifierType(body.targetType);
  }

  await collectionMinEditorPermission(event);

  const { collectionId, version } = await getRelationDraftVersion(event);

  const { source, ...target } = body;

  const relationId = await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);

    await getRelationSourceResource(version.id, source, tx);

    const id = await createDraftRelation(tx, version.id, source, target);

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
    data: await getRelationsItem(relationId),
    message: "Relation created",
    statusCode: 201,
  };
});
