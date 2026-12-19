import { z } from "zod";
import { getJson } from "./getJson";
import { metricsOnly, noDetailsSchema } from "./metricsOnly";
import type { IdentifierScraper } from "./types";

const API_URL = "https://api.openalex.org";

const workDetailsSchema = z.object({
  /** Journal or series the work appeared in */
  container: z.string(),
  /** Language code, e.g. en */
  language: z.string(),
  /** OpenAlex's own type, e.g. article */
  resourceType: z.string(),
  /** Compared with the resource's own title */
  title: z.string(),
});

type OpenAlexWork = {
  awards?: unknown[] | null;
  cited_by_count: number;
  language: string | null;
  primary_location: {
    license: string | null;
    source: {
      display_name: string | null;
      host_organization_name: string | null;
    } | null;
  } | null;
  publication_date: string | null;
  title: string | null;
  type: string | null;
};

/** "CC BY-NC" from cc-by-nc; "" for what isn't a license people know by name */
const licenseName = (license: string | null | undefined): string =>
  license?.startsWith("cc-") ? license.toUpperCase().replace("-", " ") : "";

/** Looks up papers by an ID other than a DOI, e.g. pmid or pmcid */
export const openAlexWorkScraper = (
  idType: "pmcid" | "pmid",
): IdentifierScraper<z.infer<typeof workDetailsSchema>> => ({
  detailsSchema: workDetailsSchema,
  scrape: async (identifier) => {
    const work = await getJson<OpenAlexWork>(
      `${API_URL}/works/${idType}:${encodeURIComponent(identifier)}?select=awards,cited_by_count,language,primary_location,publication_date,title,type`,
    );

    if (!work) {
      return null;
    }

    const location = work.primary_location;

    return {
      details: {
        container: location?.source?.display_name ?? "",
        language: work.language ?? "",
        resourceType: work.type ?? "",
        title: work.title ?? "",
      },
      licenseName: licenseName(location?.license),
      licenseUrl: "",
      metrics: [
        { metric: "citations", source: "openalex", value: work.cited_by_count },
        {
          metric: "grants",
          source: "openalex",
          value: work.awards?.length ?? 0,
        },
      ],
      publishedDate: work.publication_date ?? "",
      publisher: location?.source?.host_organization_name ?? "",
      source: "openalex",
    };
  },
});

/**
 * Counts the works of a person, organization or journal. Not their citations:
 * an organization can have millions, which would drown out those of the
 * collection's own outputs.
 */
export const openAlexEntityScraper = (
  path: "authors/orcid" | "institutions/ror" | "sources/issn",
): IdentifierScraper<z.infer<typeof noDetailsSchema>> => ({
  detailsSchema: noDetailsSchema,
  scrape: async (identifier) => {
    const entity = await getJson<{ works_count: number }>(
      `${API_URL}/${path}:${encodeURIComponent(identifier)}?select=works_count`,
    );

    return entity
      ? metricsOnly("openalex", [
          { metric: "works", source: "openalex", value: entity.works_count },
        ])
      : null;
  },
});
