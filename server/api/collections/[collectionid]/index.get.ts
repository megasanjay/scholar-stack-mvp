export default defineEventHandler(async (event) => {
  await requireUserSession(event);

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

  const resources = latestVersion?.Resource ?? [];

  // Settings needs this to know whether delete and reset are possible
  const publishedVersion = await prisma.version.findFirst({
    orderBy: { created: "desc" },
    select: {
      id: true,
      collectionDescription: true,
      collectionTitle: true,
      creators: true,
      endDate: true,
      endDatePrecision: true,
      fundingReferences: true,
      keywords: true,
      license: true,
      startDate: true,
      startDatePrecision: true,
      websiteUrl: true,
    },
    where: { collectionId, published: true },
  });

  const draft =
    latestVersion && !latestVersion.published ? latestVersion : null;

  // A draft has unpublished changes if it differs from the last published
  // version. Drafts start as clones (action "clone"), so any other action on a
  // resource or relation is an edit. A collection that was never published
  // has unpublished changes as soon as it has a draft.
  let hasUnpublishedChanges = false;

  // Which versioned details differ from the last published version. Empty
  // before the first publish, when everything is new
  let changedDetails: CollectionDetailField[] = [];

  // Relations added, updated or removed in the draft, by action
  const changedRelations: Record<string, number> = {};

  if (draft && !publishedVersion) {
    hasUnpublishedChanges = true;
  } else if (draft && publishedVersion) {
    const isEdited = (action: string | null) =>
      action !== null && action !== "clone";

    const editedFilter = {
      versionId: draft.id,
      action: { not: "clone" },
    };

    const [internalRelationEdits, externalRelationEdits] = await Promise.all([
      prisma.internalRelation.groupBy({
        _count: { _all: true },
        by: ["action"],
        where: editedFilter,
      }),
      prisma.externalRelation.groupBy({
        _count: { _all: true },
        by: ["action"],
        where: editedFilter,
      }),
    ]);

    for (const row of [...internalRelationEdits, ...externalRelationEdits]) {
      if (!row.action) continue;

      changedRelations[row.action] =
        (changedRelations[row.action] ?? 0) + row._count._all;
    }

    const sameJson = (a: unknown, b: unknown) =>
      JSON.stringify(a) === JSON.stringify(b);

    const detailChecks: Record<CollectionDetailField, boolean> = {
      title: draft.collectionTitle !== publishedVersion.collectionTitle,
      description:
        draft.collectionDescription !== publishedVersion.collectionDescription,
      creators: !sameJson(draft.creators, publishedVersion.creators),
      keywords: !sameJson(draft.keywords, publishedVersion.keywords),
      license: draft.license !== publishedVersion.license,
      websiteUrl: draft.websiteUrl !== publishedVersion.websiteUrl,
      dates:
        draft.startDate?.getTime() !== publishedVersion.startDate?.getTime() ||
        draft.startDatePrecision !== publishedVersion.startDatePrecision ||
        draft.endDate?.getTime() !== publishedVersion.endDate?.getTime() ||
        draft.endDatePrecision !== publishedVersion.endDatePrecision,
      fundingReferences: !sameJson(
        draft.fundingReferences,
        publishedVersion.fundingReferences,
      ),
    };

    changedDetails = (
      Object.keys(detailChecks) as CollectionDetailField[]
    ).filter((field) => detailChecks[field]);

    hasUnpublishedChanges =
      changedDetails.length > 0 ||
      draft.Resource.some((resource) => isEdited(resource.action)) ||
      internalRelationEdits.length > 0 ||
      externalRelationEdits.length > 0;
  }

  return {
    id: collection.id,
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
    hasPublishedVersion: !!publishedVersion,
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
          changelog: latestVersion.changelog,
          created: latestVersion.created,
          published: latestVersion.published,
          publishedOn: latestVersion.publishedOn,
          updated: latestVersion.updated,
        }
      : null,
  };
});
