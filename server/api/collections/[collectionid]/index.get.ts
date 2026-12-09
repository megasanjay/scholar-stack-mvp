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
      prisma.internalRelation.count({ where: editedFilter }),
      prisma.externalRelation.count({ where: editedFilter }),
    ]);

    hasUnpublishedChanges =
      draft.collectionTitle !== publishedVersion.collectionTitle ||
      draft.collectionDescription !== publishedVersion.collectionDescription ||
      JSON.stringify(draft.creators) !==
        JSON.stringify(publishedVersion.creators) ||
      draft.Resource.some((resource) => isEdited(resource.action)) ||
      internalRelationEdits > 0 ||
      externalRelationEdits > 0;
  }

  return {
    id: collection.id,
    title: latestVersion?.collectionTitle ?? "",
    created: collection.created,
    description: latestVersion?.collectionDescription ?? "",
    hasPublishedVersion: !!publishedVersion,
    hasUnpublishedChanges,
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
