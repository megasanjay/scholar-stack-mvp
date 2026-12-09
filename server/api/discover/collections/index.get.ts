const pageSize = 10;

export default defineEventHandler(async (event) => {
  const { page } = getQuery(event);

  // Fall back to the first page for missing, non-numeric or negative values
  const requestedPage = Number.parseInt(String(page ?? "0"), 10);
  const parsedPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 0;

  const publishedVersions = await prisma.version.findMany({
    include: { collection: true },
    orderBy: { publishedOn: "desc" },
    skip: parsedPage * pageSize,
    take: pageSize,
    where: { collection: { private: false }, published: true },
  });

  // Count stars for every collection on the page in one query
  const starCounts = await prisma.starred.groupBy({
    _count: { _all: true },
    by: ["collectionId"],
    where: {
      collectionId: {
        in: publishedVersions.map((version) => version.collectionId),
      },
    },
  });

  const starsByCollection = new Map(
    starCounts.map((row) => [row.collectionId, row._count._all]),
  );

  const response = publishedVersions.map((version) => {
    return {
      ...version,
      stars: starsByCollection.get(version.collectionId) ?? 0,
      views: fakeViewCount(version.collectionId),
    };
  });

  // Get the total number of published collections
  const total = await prisma.version.count({
    where: { collection: { private: false }, published: true },
  });

  const totalPages = Math.ceil(total / pageSize);

  return {
    collections: response || [],
    count: total,
    pageSize,
    total: totalPages,
  };
});
