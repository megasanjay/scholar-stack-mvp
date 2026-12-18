import { getJson } from "./getJson";
import type { ScrapedMetric } from "./types";

/**
 * For sources that only add numbers: when one can't be reached, the rest of
 * the lookup still counts, and the numbers stored earlier stay.
 */
const getOptionalJson = async <T>(url: string): Promise<T | null> => {
  try {
    return await getJson<T>(url);
  } catch (error) {
    console.warn(
      `Skipped ${url}: ${error instanceof Error ? error.message : error}`,
    );

    return null;
  }
};

/** Citations, and the grants a work acknowledges, as OpenAlex counts them */
export const openAlexMetrics = async (
  doi: string,
): Promise<ScrapedMetric[]> => {
  const work = await getOptionalJson<{
    awards?: unknown[] | null;
    cited_by_count: number;
  }>(
    `https://api.openalex.org/works/doi:${encodeURIComponent(doi)}?select=cited_by_count,awards`,
  );

  return work
    ? [
        {
          metric: "citations",
          source: "openalex",
          value: work.cited_by_count,
        },
        {
          metric: "grants",
          source: "openalex",
          value: work.awards?.length ?? 0,
        },
      ]
    : [];
};

/** Views and downloads of a Zenodo record; nothing for any other DOI */
export const zenodoMetrics = async (doi: string): Promise<ScrapedMetric[]> => {
  const recordId = /^10\.5281\/zenodo\.(\d+)$/.exec(doi)?.[1];

  if (!recordId) {
    return [];
  }

  const record = await getOptionalJson<{
    conceptdoi?: string;
    stats?: {
      downloads: number;
      version_downloads: number;
      version_views: number;
      views: number;
    };
  }>(`https://zenodo.org/api/records/${recordId}`);

  if (!record?.stats) {
    return [];
  }

  const { stats } = record;

  // One DOI stands for all versions together, the others for a version each
  const allVersions = record.conceptdoi?.toLowerCase() === doi;

  return [
    {
      metric: "views",
      source: "zenodo",
      value: allVersions ? stats.views : stats.version_views,
    },
    {
      metric: "downloads",
      source: "zenodo",
      value: allVersions ? stats.downloads : stats.version_downloads,
    },
  ];
};

/**
 * Repositories that depend on a package published from this one. A repository
 * can have many packages, whose dependents overlap, so only the most used one
 * counts.
 */
export const dependentsMetrics = async (
  repositoryUrl: string,
): Promise<ScrapedMetric[]> => {
  const query = new URLSearchParams({
    order: "desc",
    per_page: "1",
    repository_url: repositoryUrl,
    sort: "dependent_repos_count",
  });

  const packages = await getOptionalJson<{ dependent_repos_count: number }[]>(
    `https://packages.ecosyste.ms/api/v1/packages/lookup?${query}`,
  );

  return packages?.[0]
    ? [
        {
          metric: "dependents",
          source: "ecosystems",
          value: packages[0].dependent_repos_count,
        },
      ]
    : [];
};
