/**
 * A collection with its draft, or its latest version when there is none.
 * `?resources=false` leaves the list of resources empty.
 */
export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);

  await collectionMinViewerPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };

  const collectionId = parseInt(collectionid);

  /**
   * TODO: split this into three queries
   */
  const collection = await prisma.collection.findUnique({
    include: {
      CollectionSlug: {
        orderBy: { created: "asc" },
        select: { created: true, slug: true },
      },
      Workspace: { select: { type: true } },
    },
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

  const draft =
    latestVersion && !latestVersion.published ? latestVersion : null;

  const listed =
    getQuery(event).resources === "false"
      ? []
      : (latestVersion?.Resource ?? []);

  // Only a draft's own changes are up for review
  const changed = draft
    ? listed.filter(({ action }) => action === "create" || action === "update")
    : [];

  const [agentNames, fieldChanges, identifierChecks] = await Promise.all([
    latestVersion && listed.length
      ? draftAgentNames(latestVersion.id)
      : new Map<string, string>(),
    resourceChanges(changed),
    checkIdentifiers(changed),
  ]);

  const resources = listed.map((resource) => ({
    ...resource,
    agentName: agentNames.get(resource.id) ?? null,
    changes: fieldChanges.get(resource.id) ?? [],
    identifierCheck: identifierChecks.get(resource.id) ?? null,
  }));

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
    education: (latestVersion?.education ?? []) as unknown as CareerEntry[],
    endDate: latestVersion
      ? formatPartialDate(latestVersion.endDate, latestVersion.endDatePrecision)
      : null,
    fundingReferences: (latestVersion?.fundingReferences ??
      []) as unknown as FundingReference[],
    keywords: latestVersion?.keywords ?? [],
    license: latestVersion?.license ?? "",
    positions: (latestVersion?.positions ?? []) as unknown as CareerEntry[],
    startDate: latestVersion
      ? formatPartialDate(
          latestVersion.startDate,
          latestVersion.startDatePrecision,
        )
      : null,
    subjectIdentifier: latestVersion?.subjectIdentifier ?? null,
    subjectIdentifierType: latestVersion?.subjectIdentifierType ?? null,
    websiteUrl: latestVersion?.websiteUrl ?? "",
    hasPublishedVersion,
    hasUnpublishedChanges,
    changedDetails,
    changedRelations,
    imageUrl: collection.imageUrl,
    addresses: collection.CollectionSlug.map(({ created, slug }) => ({
      created,
      current: slug === collection.slug,
      slug,
    })),
    resourceCount: latestVersion?.Resource.length ?? 0,
    resources,
    type: latestVersion?.type ?? "other",
    updated: collection.updated,
    workspaceId: collection.workspaceId,
    workspaceType: collection.Workspace.type,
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
