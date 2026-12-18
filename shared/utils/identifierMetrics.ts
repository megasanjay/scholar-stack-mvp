/**
 * The numbers an identifier can have, whatever its type. Scrapers pick from
 * this list, so the same thing has one name everywhere and can be totalled
 * across a collection. Add an entry when none of these means the same.
 *
 * Only counts that say something about use, reach or size belong here. Facts
 * such as a protein's length go in the metadata's `details`.
 */
export const IDENTIFIER_METRICS = {
  // Any type
  citations: { one: "citation", other: "citations" }, // works that cite it
  downloads: { one: "download", other: "downloads" },
  grants: { one: "grant acknowledgement", other: "grant acknowledgements" }, // named in the work
  publications: { one: "publication", other: "publications" }, // that mention a gene, protein, trial, ...
  views: { one: "view", other: "views" },

  wikipediaArticles: { one: "Wikipedia article", other: "Wikipedia articles" }, // one per language
  works: { one: "published work", other: "published works" }, // by a person, organization or journal

  // Repositories and packages
  dependents: { one: "dependent", other: "dependents" }, // projects that use it
  forks: { one: "fork", other: "forks" },
  monthlyDownloads: { one: "monthly download", other: "monthly downloads" }, // for sources without a total
  stars: { one: "star", other: "stars" },

  // Genes and proteins
  interactions: { one: "interaction", other: "interactions" }, // known partners
  structures: { one: "structure", other: "structures" }, // solved 3D structures
  variants: { one: "variant", other: "variants" }, // reported variants

  // Ontologies and their terms
  annotations: { one: "annotation", other: "annotations" }, // records tagged with it
  terms: { one: "term", other: "terms" }, // terms it defines
} satisfies Record<string, { one: string; other: string }>;

export type IdentifierMetricName = keyof typeof IDENTIFIER_METRICS;

/** "27,309 citations", or "" for a metric that isn't in the list */
export const formatIdentifierMetric = (
  metric: string,
  value: number,
): string => {
  if (!Object.hasOwn(IDENTIFIER_METRICS, metric)) {
    return "";
  }

  const { one, other } = IDENTIFIER_METRICS[metric as IdentifierMetricName];

  return `${value.toLocaleString("en-US")} ${value === 1 ? one : other}`;
};
