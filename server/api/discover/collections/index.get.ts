const PAGE_SIZE = 12;

/** The catalog page: matching collections, and counts for its filters */
export default defineEventHandler(async (event) => {
  const parsed = catalogQuerySchema.safeParse(getQuery(event));

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: "Invalid query" });
  }

  const [results, facets] = await Promise.all([
    searchCatalog(parsed.data, PAGE_SIZE),
    catalogFacets(parsed.data),
  ]);

  return {
    ...results,
    collections: results.collections.map((collection) => ({
      ...collection,
      views: fakeViewCount(collection.id),
    })),
    facets,
  };
});
