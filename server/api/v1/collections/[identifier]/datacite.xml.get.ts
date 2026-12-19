/** Public API: a published version as a DataCite XML record */
export default defineEventHandler(async (event) => {
  limitPublicApi(event);

  const record = buildDataciteXml(await getPublishedCollection(event));

  cachePublicApi(event);
  // Not DataCite's own media type, which some browsers download instead of show
  setResponseHeader(event, "Content-Type", "application/xml; charset=utf-8");

  return record;
});
