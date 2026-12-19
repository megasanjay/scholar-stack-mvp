export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinViewerPermission(event);

  const { collectionId, workspaceId } = await collectionContext(event);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  // get the draft version of the collection.
  const version = await prisma.version.findFirst({
    include: {
      ExternalRelation: {
        include: {
          source: true,
        },
      },
      InternalRelation: {
        include: {
          source: true,
          target: true,
        },
      },
    },
    where: { collectionId, published: false },
  });

  if (!version) {
    throw createError({
      message: "No version found",
      statusCode: 404,
    });
  }

  const relations: AllRelationsItem[] = [
    ...version.InternalRelation.map(formatInternalRelation),
    ...version.ExternalRelation.map(formatExternalRelation),
  ];

  const [agentNames, changes] = await Promise.all([
    draftAgentNames(version.id),
    relationChanges(relations),
  ]);

  return relations.map((relation) => ({
    ...relation,
    agentName: agentNames.get(relation.id) ?? null,
    changes: changes.get(relation.id) ?? [],
  }));
});
