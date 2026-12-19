/**
 * Placeholder: these DOIs aren't registered, so they don't resolve. Replace it
 * with our own prefix from DataCite once we have one.
 *
 * Until then the public API and the metadata files identify collections by their
 * URL. When DOIs are registered, also add them in server/utils/publicApi.
 */
export const DOI_PREFIX = "10.9898";

/** The DOI of a collection, whatever the version */
export const buildCollectionDoi = (collectionId: number | string) =>
  `${DOI_PREFIX}/sciconnect.${collectionId}`;

/** The DOI of one published version */
export const buildVersionDoi = (
  collectionId: number | string,
  versionId: number | string,
) => `${buildCollectionDoi(collectionId)}.${versionId}`;
