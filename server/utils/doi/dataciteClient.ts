const REQUEST_TIMEOUT_MS = 30 * 1000;

/**
 * The DataCite account DOIs are registered with, or null while there is none.
 * Read from process.env, not runtimeConfig: Nuxt turns values that look like
 * numbers into numbers, and the prefix 10.12340 would lose its last digit.
 */
export const dataciteConfig = () => {
  const prefix = process.env.DATACITE_PREFIX?.trim();
  const repositoryId = process.env.DATACITE_REPOSITORY_ID?.trim();
  const password = process.env.DATACITE_PASSWORD;

  if (!prefix || !repositoryId || !password) return null;

  // The test system unless told otherwise: real DOIs can never be deleted
  const apiUrl = (
    process.env.DATACITE_API_URL || "https://api.test.datacite.org"
  ).replace(/\/+$/, "");

  return { apiUrl, password, prefix, repositoryId };
};

/**
 * Register a DOI with its metadata, or replace the metadata it has. Sending
 * the same record again is harmless, so a failed attempt can be repeated.
 * @throws when DataCite doesn't accept it
 */
export const putDataciteDoi = async (
  config: NonNullable<ReturnType<typeof dataciteConfig>>,
  doi: string,
  record: object,
) => {
  const credentials = Buffer.from(
    `${config.repositoryId}:${config.password}`,
  ).toString("base64");

  const response = await fetch(
    `${config.apiUrl}/dois/${encodeURIComponent(doi)}`,
    {
      body: JSON.stringify({
        data: {
          // "publish" makes the DOI findable, and keeps it so on updates
          attributes: { ...record, doi, event: "publish" },
          type: "dois",
        },
      }),
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/vnd.api+json",
      },
      method: "PUT",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    const body = (await response.text()).slice(0, 500);

    throw new Error(`DataCite answered ${response.status}: ${body}`);
  }
};
