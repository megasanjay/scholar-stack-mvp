/** Public API: a published version as a DataCite JSON record */
export default defineEventHandler(async (event) => {
  limitPublicApi(event);

  const record = buildDataciteJson(await getPublishedCollection(event));

  cachePublicApi(event);
  setResponseHeader(
    event,
    "Content-Type",
    "application/vnd.datacite.datacite+json",
  );

  return record;
});
