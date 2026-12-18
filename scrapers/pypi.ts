import { getJson } from "./getJson";
import { metricsOnly, noDetailsSchema } from "./metricsOnly";
import type { IdentifierScraper, ScrapedMetric } from "./types";

type Package = {
  dependent_repos_count: number;
  downloads: number | null;
  downloads_period: string | null;
  normalized_licenses: string[] | null;
};

/** Looks up a Python package through ecosyste.ms, as PyPI has no counts */
export const pypiScraper: IdentifierScraper = {
  detailsSchema: noDetailsSchema,
  scrape: async (identifier) => {
    const found = await getJson<Package>(
      `https://packages.ecosyste.ms/api/v1/registries/pypi.org/packages/${encodeURIComponent(identifier)}`,
    );

    if (!found) {
      return null;
    }

    const metrics: ScrapedMetric[] = [
      {
        metric: "dependents",
        source: "ecosystems",
        value: found.dependent_repos_count,
      },
    ];

    if (found.downloads !== null && found.downloads_period === "last-month") {
      metrics.push({
        metric: "monthlyDownloads",
        source: "ecosystems",
        value: found.downloads,
      });
    }

    return {
      ...metricsOnly("ecosystems", metrics),
      licenseName: (found.normalized_licenses ?? []).join(", "),
    };
  },
};
