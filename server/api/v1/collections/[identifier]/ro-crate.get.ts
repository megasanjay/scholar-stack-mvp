// Which kind of JSON-LD this is, whatever the version of RO-Crate
const RO_CRATE_PROFILE = "https://w3id.org/ro/crate";

/** Public API: a published version as an RO-Crate metadata document */
export default defineEventHandler(async (event) => {
  limitPublicApi(event);

  const collection = await getPublishedCollection(event);
  const crate = buildRoCrate(collection);

  cachePublicApi(event);
  setResponseHeader(
    event,
    "Content-Type",
    `application/ld+json; profile="${RO_CRATE_PROFILE}"`,
  );
  // The name the specification recommends for a crate without its own folder
  setResponseHeader(
    event,
    "Content-Disposition",
    `inline; filename="${collection.id}-ro-crate-metadata.json"`,
  );

  return crate;
});
