export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);

  await collectionMinViewerPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };

  const collectionId = parseInt(collectionid);

  /**
   * TODO: split this into three queries
   */
  const collection = await prisma.collection.findUnique({
    where: { id: collectionId },
  });

  if (!collection) {
    throw createError({
      statusCode: 404,
      statusMessage: "Collection not found",
    });
  }

  // get the latest version of the collection
  const latestVersion = await prisma.version.findFirst({
    include: {
      Resource: true,
    },
    orderBy: { created: "desc" },
    where: { collectionId },
  });

  const agentNames = latestVersion
    ? await draftAgentNames(latestVersion.id)
    : new Map<string, string>();

  const resources = (latestVersion?.Resource ?? []).map((resource) => ({
    ...resource,
    agentName: agentNames.get(resource.id) ?? null,
  }));

  const draft =
    latestVersion && !latestVersion.published ? latestVersion : null;

  // Settings needs hasPublishedVersion to know whether delete and reset are
  // possible
  const changes = await collectionDraftChanges(collectionId, draft);

  const {
    changedDetails,
    changedRelations,
    hasPublishedVersion,
    hasUnpublishedChanges,
  } = changes;

  const { changelog, generated: changelogGenerated } = draft
    ? draftChangelog(collection, draft, changes)
    : { changelog: latestVersion?.changelog ?? "", generated: false };

  return {
    id: collection.id,
    autoChangelog: collection.autoChangelog,
    title: latestVersion?.collectionTitle ?? "",
    created: collection.created,
    description: latestVersion?.collectionDescription ?? "",
    endDate: latestVersion
      ? formatPartialDate(latestVersion.endDate, latestVersion.endDatePrecision)
      : null,
    fundingReferences: (latestVersion?.fundingReferences ??
      []) as unknown as FundingReference[],
    keywords: latestVersion?.keywords ?? [],
    license: latestVersion?.license ?? "",
    startDate: latestVersion
      ? formatPartialDate(
          latestVersion.startDate,
          latestVersion.startDatePrecision,
        )
      : null,
    subjectIdentifier: collection.subjectIdentifier,
    subjectIdentifierType: collection.subjectIdentifierType,
    websiteUrl: latestVersion?.websiteUrl ?? "",
    hasPublishedVersion,
    hasUnpublishedChanges,
    changedDetails,
    changedRelations,
    imageUrl: collection.imageUrl,
    private: collection.private,
    resources,
    type: collection.type,
    updated: collection.updated,
    workspaceId: collection.workspaceId,
    version: latestVersion
      ? {
          id: latestVersion.id,
          name: latestVersion.name,
          changelog,
          changelogGenerated,
          created: latestVersion.created,
          published: latestVersion.published,
          publishedOn: latestVersion.publishedOn,
          updated: latestVersion.updated,
        }
      : null,
  };
});
