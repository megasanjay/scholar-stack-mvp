export default defineEventHandler(async (event) => {
  const { identifier: requested } = event.context.params as {
    identifier: string;
  };

  // A custom address stands for the collection, so it opens the latest version
  const identifier = await resolveCollectionSlug(requested);

  const regex = /^[cv]\d+/;

  if (!regex.test(identifier)) {
    throw createError({ message: "Invalid identifier", statusCode: 400 });
  }

  // Get the first character of the identifier
  const type = identifier[0];

  let versionId = parseInt(identifier.slice(1));

  // if the first character is "c" then it's a collection. We need to get the latest version of this collection
  if (type === "c") {
    const collectionId = parseInt(identifier.slice(1));

    const collection = await prisma.collection.findUnique({
      include: {
        Version: {
          orderBy: { created: "desc" },
          take: 1,
          where: { published: true },
        },
      },
      where: { id: collectionId },
    });

    const latestPublishedVersion = collection?.Version[0];

    // Collections with nothing published are not public
    if (!latestPublishedVersion) {
      throw createError({ message: "Collection not found", statusCode: 404 });
    }

    versionId = latestPublishedVersion.id;
  }

  const version = await prisma.version.findUnique({
    include: {
      collection: {
        select: { id: true, imageUrl: true, slug: true, updated: true },
      },
      // Only public columns: the rest track how the draft was edited
      ExternalRelation: {
        select: {
          id: true,
          resourceType: true,
          sourceId: true,
          target: true,
          targetType: true,
          type: true,
        },
      },
      InternalRelation: {
        select: {
          id: true,
          resourceType: true,
          sourceId: true,
          targetId: true,
          type: true,
        },
      },
      Resource: true,
    },
    where: { id: versionId, published: true },
  });

  if (!version) {
    throw createError({ message: "Version not found", statusCode: 404 });
  }

  const allVersions = await prisma.version.findMany({
    orderBy: { created: "desc" },
    select: { id: true, name: true, publishedOn: true },
    where: {
      collectionId: version.collectionId,
      published: true,
    },
  });

  const stars = await prisma.starred.count({
    where: { collectionId: version.collectionId },
  });

  const dois = await collectionDois(version.collectionId);

  // Listed one by one so that private columns, such as provenance, and new ones
  // don't become public by accident
  return {
    id: version.id,
    name: version.name,
    type: version.type,
    changelog: version.changelog,
    collection: version.collection,
    collectionDescription: version.collectionDescription,
    collectionId: version.collectionId,
    collectionTitle: version.collectionTitle,
    creators: version.creators,
    dois: {
      collection: dois.collection,
      enabled: dois.enabled,
      version: dois.versions.get(version.id) ?? null,
    },
    ExternalRelation: version.ExternalRelation,
    InternalRelation: version.InternalRelation,
    isLatestVersion:
      allVersions.length > 1 ? allVersions[0]?.id === version.id : true,
    keywords: version.keywords,
    publishedOn: version.publishedOn,
    Resource: await withIdentifierMetadata(version.Resource),
    stars,
    Versions: allVersions,
    websiteUrl: version.websiteUrl,
    ...publicVersionDetails(version),
  };
});
