import { z } from "zod";
import { safeHttpUrl } from "../shared/utils/identifier";
import { openAlexMetrics, zenodoMetrics } from "./extraMetrics";
import { getJson } from "./getJson";
import type { IdentifierScraper, ScrapedMetric, ScrapeResult } from "./types";

const MAX_CREATORS = 50;
const MAX_SUBJECTS = 30;

const detailsSchema = z.object({
  /** Journal or series the work appeared in */
  container: z.string(),
  /** All creators, including those left out of `creators` */
  creatorCount: z.number().int(),
  creators: z.array(z.object({ name: z.string(), orcid: z.string() })),
  /** Language code, e.g. en */
  language: z.string(),
  /** The registry's own type, e.g. Dataset or journal-article */
  resourceType: z.string(),
  subjects: z.array(z.string()),
  /** Compared with the resource's own title */
  title: z.string(),
  version: z.string(),
});

type DoiDetails = z.infer<typeof detailsSchema>;

type DataCiteAttributes = {
  citationCount?: number | null;
  container?: { title?: string | null } | null;
  creators?:
    | {
        name?: string | null;
        nameIdentifiers?: { nameIdentifier?: string | null }[] | null;
      }[]
    | null;
  dates?: { date?: string | null; dateType?: string | null }[] | null;
  downloadCount?: number | null;
  language?: string | null;
  publicationYear?: number | string | null;
  publisher?: string | null;
  rightsList?:
    | {
        rights?: string | null;
        rightsIdentifier?: string | null;
        rightsUri?: string | null;
      }[]
    | null;
  subjects?: { subject?: string | null }[] | null;
  titles?: { title?: string | null }[] | null;
  types?: {
    resourceType?: string | null;
    resourceTypeGeneral?: string | null;
  } | null;
  version?: string | null;
  viewCount?: number | null;
};

type CrossrefWork = {
  author?: {
    name?: string;
    family?: string;
    given?: string;
    ORCID?: string;
  }[];
  "container-title"?: string[];
  "is-referenced-by-count"?: number;
  issued?: { "date-parts"?: (number | null)[][] };
  language?: string;
  license?: { "content-version"?: string; URL?: string }[];
  publisher?: string;
  subject?: string[];
  title?: string[];
  type?: string;
};

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const toOrcid = (value: unknown): string =>
  /\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i.exec(text(value))?.[0].toUpperCase() ?? "";

/** The date part of an ISO date or timestamp; "" for ranges and free text */
const toPartialDate = (value: unknown): string =>
  /^(\d{4}(?:-\d{2}(?:-\d{2})?)?)(?:T.*)?$/.exec(text(value))?.[1] ?? "";

const count = (
  metric: ScrapedMetric["metric"],
  source: string,
  value: unknown,
): ScrapedMetric[] =>
  typeof value === "number" ? [{ metric, source, value }] : [];

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

/** "CC BY 4.0" from a Creative Commons URL, which is all Crossref gives */
const creativeCommonsName = (url: string): string => {
  const [, kind, version] =
    /creativecommons\.org\/(?:licenses|publicdomain)\/([a-z-]+)\/(\d\.\d)/i.exec(
      url,
    ) ?? [];

  if (!kind || !version) {
    return "";
  }

  return kind.toLowerCase() === "zero"
    ? `CC0 ${version}`
    : `CC ${kind.toUpperCase()} ${version}`;
};

/**
 * Field choices follow slim_datacite_record in data-S-index/s-index-pipeline,
 * so both projects read a DataCite record the same way.
 */
const fromDataCite = (
  attributes: DataCiteAttributes,
): ScrapeResult<DoiDetails> => {
  const creators = (attributes.creators ?? []).filter((c) => text(c.name));
  const rightsList = attributes.rightsList ?? [];

  // Repositories also list access rights here ("Open Access"), so prefer an
  // entry that names an actual license
  const rights =
    rightsList.find((r) => text(r.rightsIdentifier)) ??
    rightsList.find((r) => safeHttpUrl(r.rightsUri)) ??
    rightsList[0];

  return {
    details: {
      container: text(attributes.container?.title),
      creatorCount: creators.length,
      creators: creators.slice(0, MAX_CREATORS).map((creator) => ({
        name: text(creator.name),
        orcid:
          (creator.nameIdentifiers ?? [])
            .map((id) => toOrcid(id.nameIdentifier))
            .find(Boolean) ?? "",
      })),
      language: text(attributes.language),
      resourceType:
        text(attributes.types?.resourceTypeGeneral) ||
        text(attributes.types?.resourceType),
      subjects: unique(
        (attributes.subjects ?? []).map((s) => text(s.subject)),
      ).slice(0, MAX_SUBJECTS),
      title: text(attributes.titles?.[0]?.title),
      version: text(attributes.version),
    },
    licenseName: text(rights?.rights) || text(rights?.rightsIdentifier),
    licenseUrl: safeHttpUrl(rights?.rightsUri) ?? "",
    metrics: [
      ...count("citations", "datacite", attributes.citationCount),
      // Zero unless the repository reports its usage to DataCite
      ...count("downloads", "datacite", attributes.downloadCount),
      ...count("views", "datacite", attributes.viewCount),
    ],
    // The issue date is optional in DataCite; the year is not
    publishedDate:
      toPartialDate(
        attributes.dates?.find((d) => d.dateType === "Issued")?.date,
      ) || toPartialDate(String(attributes.publicationYear ?? "")),
    publisher: text(attributes.publisher),
    source: "datacite",
  };
};

const fromCrossref = (work: CrossrefWork): ScrapeResult<DoiDetails> => {
  const creators = (work.author ?? [])
    .map((author) => ({
      name:
        [author.family, author.given].map(text).filter(Boolean).join(", ") ||
        text(author.name),
      orcid: toOrcid(author.ORCID),
    }))
    .filter((creator) => creator.name);

  // "vor" is the published article; the others cover text mining and preprints
  const license =
    work.license?.find((l) => l["content-version"] === "vor") ??
    work.license?.[0];
  const licenseUrl = safeHttpUrl(license?.URL) ?? "";

  return {
    details: {
      container: text(work["container-title"]?.[0]),
      creatorCount: creators.length,
      creators: creators.slice(0, MAX_CREATORS),
      language: text(work.language),
      resourceType: text(work.type),
      subjects: unique((work.subject ?? []).map(text)).slice(0, MAX_SUBJECTS),
      title: text(work.title?.[0]),
      version: "",
    },
    licenseName: creativeCommonsName(licenseUrl),
    licenseUrl,
    metrics: count("citations", "crossref", work["is-referenced-by-count"]),
    publishedDate: (work.issued?.["date-parts"]?.[0] ?? [])
      .filter((part) => part !== null)
      .map((part) => String(part).padStart(2, "0"))
      .join("-"),
    publisher: text(work.publisher),
    source: "crossref",
  };
};

/**
 * Looks a DOI up where it was registered. DataCite covers most datasets and
 * software, Crossref most papers.
 */
const lookUp = async (
  doi: string,
): Promise<ScrapeResult<DoiDetails> | null> => {
  const id = encodeURIComponent(doi);

  const dataCite = await getJson<{
    data: { attributes: DataCiteAttributes };
  }>(`https://api.datacite.org/dois/${id}`);

  if (dataCite) {
    return fromDataCite(dataCite.data.attributes);
  }

  const crossref = await getJson<{ message: CrossrefWork }>(
    `https://api.crossref.org/works/${id}`,
  );

  return crossref ? fromCrossref(crossref.message) : null;
};

export const doiScraper: IdentifierScraper<DoiDetails> = {
  detailsSchema,
  scrape: async (doi) => {
    const result = await lookUp(doi);

    if (!result) {
      return null;
    }

    const extra = await Promise.all([openAlexMetrics(doi), zenodoMetrics(doi)]);

    return { ...result, metrics: [...result.metrics, ...extra.flat()] };
  },
};
