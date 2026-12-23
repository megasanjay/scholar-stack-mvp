export default defineEventHandler(async (event) => {
  const { agent, userId } = await requireUserOrAgent(event);
  await collectionMinViewerPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  const validationResults = await validateCollectionDraftVersion(collectionId);

  // Shown to whoever is about to publish. Agents can't
  const draft = agent
    ? null
    : await prisma.version.findFirst({
        select: { id: true, collectionId: true },
        where: { collectionId, published: false },
      });

  const [provenance] = await nameAgentOwners([
    draft ? await draftProvenance(draft, userId) : null,
  ]);

  return {
    errors: validationResults.errors || [],
    nextVersion: await collectionNextVersionName(collectionId),
    provenance: provenance ?? null,
    statusCode: 200,
    valid: validationResults.valid || false,
  };
});
