/** Public API: a published version, with its resources and relations */
export default defineEventHandler(async (event) => {
  limitPublicApi(event);

  const collection = await getPublishedCollection(event);

  cachePublicApi(event);

  return collection;
});
