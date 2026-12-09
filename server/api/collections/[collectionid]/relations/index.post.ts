/**
 * Create a relation from a resource in this collection. The body's `external`
 * flag says whether the target is another resource in this collection
 * (`false`) or an identifier outside of it (`true`).
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  const body = await parseRelationBody(event, relationCreateBodySchema);

  await collectionMinEditorPermission(event);

  const { collectionId, version } = await getRelationDraftVersion(event);

  const { source, ...target } = body;

  await getRelationSourceResource(version.id, source);

  const relationId = await prisma.$transaction((tx) =>
    createDraftRelation(tx, version.id, source, target),
  );

  await touchCollection(collectionId);

  return {
    data: await getRelationsItem(relationId),
    message: "Relation created",
    statusCode: 201,
  };
});
