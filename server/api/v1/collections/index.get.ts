import { z } from "zod";

const pageSizeSchema = z.coerce.number().int().min(1).max(100).catch(50);

/** Public API: search the catalog. No account needed */
export default defineEventHandler(async (event) => {
  limitPublicApi(event);

  const query = getQuery(event);
  const parsed = catalogQuerySchema.safeParse(query);

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: "Invalid query" });
  }

  const { collections, count, page, pageSize, totalPages } =
    await searchCatalog(parsed.data, pageSizeSchema.parse(query.pageSize));

  cachePublicApi(event);

  return {
    collections: collections.map((collection) => ({
      id: `v${collection.versionId}`,
      collectionId: `c${collection.id}`,
      type: collection.type,
      title: collection.title || "Untitled collection",
      creators: collection.creators,
      description: collection.description,
      keywords: collection.keywords,
      organization: collection.org,
      publishedOn: collection.publishedOn,
      resourceCount: collection.resourceCount,
      url: `${SITE_URL}/api/v1/collections/v${collection.versionId}`,
      version: collection.versionName,
    })),
    count,
    page,
    pageSize,
    totalPages,
  };
});
