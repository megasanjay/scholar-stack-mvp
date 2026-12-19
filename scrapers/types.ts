import type { z } from "zod";
import type { IdentifierMetricName } from "../shared/utils/identifierMetrics";

export type ScrapedMetric = {
  metric: IdentifierMetricName;
  /** Who counted, e.g. github or uniprot. The same metric can have several sources */
  source: string;
  value: number;
};

/**
 * What every identifier type has in common; "" for what doesn't apply. No title
 * or description: people write their own on the resource. A title to check
 * theirs against goes in `details.title`.
 */
export type ScrapeResult<Details> = {
  /** Everything specific to this identifier type */
  details: Details;
  licenseName: string;
  licenseUrl: string;
  metrics: ScrapedMetric[];
  /** As precise as is known: 2020, 2020-09 or 2020-09-16 */
  publishedDate: string;
  publisher: string;
  /** Where the metadata came from, e.g. datacite, github or uniprot */
  source: string;
};

/**
 * Looks up one identifier type. To support another type, write a scraper and
 * add it to the list in ./index.ts; the tables stay as they are.
 */
export type IdentifierScraper<Details = unknown> = {
  /** Checked before `details` is stored */
  detailsSchema: z.ZodType<Details>;
  /**
   * Gets an identifier as normalizeIdentifier in shared/utils/identifier.ts
   * spells it.
   * Fetch with getJson, which keeps to the source's rate limit.
   * @returns null when it doesn't exist; throws when the source can't be reached
   */
  scrape: (identifier: string) => Promise<ScrapeResult<Details> | null>;
};
