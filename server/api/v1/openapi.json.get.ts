/** Describes the public API, for tools and agents */
export default defineEventHandler((event) => {
  cachePublicApi(event);

  return openApiDocument();
});
