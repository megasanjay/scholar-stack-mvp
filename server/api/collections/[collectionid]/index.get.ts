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
  const version = await prisma.version.findMany({
    include: {
      Resource: true,
    },
    orderBy: { created: "desc" },
    take: 1,
    where: { collectionId },
  });

  const resources = version.length > 0 ? version[0].Resource : [];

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

  const draft = version[0] && !version[0].published ? version[0] : null;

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
    title: version.length > 0 ? version[0].collectionTitle : "",
    created: collection.created,
    description: version.length > 0 ? version[0].collectionDescription : "",
    hasPublishedVersion: !!publishedVersion,
    hasUnpublishedChanges,
    imageUrl: collection.imageUrl,
    private: collection.private,
    resources,
    type: collection.type,
    updated: collection.updated,
    workspaceId: collection.workspaceId,
    version:
      version.length > 0
        ? {
            id: version[0].id,
            name: version[0].name,
            changelog: version[0].changelog,
            created: version[0].created,
            published: version[0].published,
            publishedOn: version[0].publishedOn,
            updated: version[0].updated,
          }
        : null,
  };
});
