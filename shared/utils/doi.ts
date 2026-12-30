/**
 * Shown on public pages while no DOI prefix is set up. These DOIs aren't
 * registered, so they don't resolve, and they never leave the public page.
 */
export const PLACEHOLDER_DOI_PREFIX = "10.9898";

/*
 * "sciconnect" is written out on purpose: a registered DOI can never change, so
 * it must not follow APP_NAME.
 */

/** The DOI of a collection, whatever the version. Named after its c page */
export const buildCollectionDoi = (
  prefix: string,
  collectionId: number | string,
) => `${prefix}/sciconnect.c${collectionId}`;

/** The DOI of one published version. Named after its v page */
export const buildVersionDoi = (prefix: string, versionId: number | string) =>
  `${prefix}/sciconnect.v${versionId}`;
