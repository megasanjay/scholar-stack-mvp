/**
 * Builds a DataCite Metadata Schema 4.5 XML record for a published
 * collection version. Resource-to-resource relations have no place in a
 * DataCite record, so only the collection's own metadata and its resources
 * (as HasPart) are included; the JSON export keeps everything.
 */

interface DataciteCreator {
  affiliation?: string | null;
  creatorName: string;
  familyName?: string | null;
  givenName?: string | null;
  identifier?: string | null;
  identifierType?: string | null;
  nameType?: string | null;
}

interface DataciteFundingReference {
  funderName: string;
  funderIdentifier?: string;
  funderIdentifierType?: string;
  awardNumber?: string;
  awardTitle?: string;
}

interface DataciteResource {
  identifier: string;
  identifierType: string;
  resourceType: string;
}

export interface DataciteInput {
  doi: string;
  title: string;
  description: string;
  creators: DataciteCreator[];
  publisher: string;
  publishedOn?: string | Date | null;
  collectionTypeLabel: string;
  version: string;
  keywords: string[];
  license: string;
  websiteUrl: string;
  /** Project dates: "2025", "2025-03" or "2025-03-01" */
  startDate?: string | null;
  endDate?: string | null;
  fundingReferences: DataciteFundingReference[];
  collectionDoi: string;
  resources: DataciteResource[];
}

const NAME_IDENTIFIER_SCHEMES: Record<string, { scheme: string; uri: string }> =
  {
    ISNI: { scheme: "ISNI", uri: "https://isni.org/isni/" },
    ORCID: { scheme: "ORCID", uri: "https://orcid.org/" },
    ROR: { scheme: "ROR", uri: "https://ror.org/" },
  };

// identifiers.org prefixes that DataCite names as relatedIdentifierType.
// Anything else is exported as an identifiers.org URL
const RELATED_IDENTIFIER_TYPES: Record<string, string> = {
  ark: "ARK",
  arxiv: "arXiv",
  cstr: "CSTR",
  doi: "DOI",
  igsn: "IGSN",
  isbn: "ISBN",
  issn: "ISSN",
  pubmed: "PMID",
  rrid: "RRID",
  url: "URL",
};

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/** Renders attributes as ` key="value"`, skipping empty values */
const attributeList = (attributes: Record<string, string | undefined>) =>
  Object.entries(attributes)
    .filter(([, value]) => value)
    .map(([key, value]) => ` ${key}="${escapeXml(value!)}"`)
    .join("");

const element = (
  name: string,
  text: string,
  attributes: Record<string, string | undefined> = {},
) => `<${name}${attributeList(attributes)}>${escapeXml(text)}</${name}>`;

/** Indents a list of child lines inside a wrapper element */
const group = (name: string, children: string[], depth = 1) => {
  if (children.length === 0) return [];

  const pad = "  ".repeat(depth);

  return [
    `${pad}<${name}>`,
    ...children.map((child) => `${pad}  ${child}`),
    `${pad}</${name}>`,
  ];
};

const isoDate = (value?: string | Date | null) =>
  value ? new Date(value).toISOString().slice(0, 10) : "";

const creatorXml = (creator: DataciteCreator) => {
  const nameType =
    creator.nameType === "Organizational" ? "Organizational" : "Personal";
  const scheme = creator.identifierType
    ? NAME_IDENTIFIER_SCHEMES[creator.identifierType.toUpperCase()]
    : undefined;

  const parts = [
    element("creatorName", creator.creatorName, { nameType }),
    nameType === "Personal" && creator.givenName
      ? element("givenName", creator.givenName)
      : "",
    nameType === "Personal" && creator.familyName
      ? element("familyName", creator.familyName)
      : "",
    scheme && creator.identifier
      ? element("nameIdentifier", `${scheme.uri}${creator.identifier}`, {
          nameIdentifierScheme: scheme.scheme,
          schemeURI: scheme.uri,
        })
      : "",
    creator.affiliation ? element("affiliation", creator.affiliation) : "",
  ].filter(Boolean);

  return `<creator>${parts.join("")}</creator>`;
};

const relatedResourceXml = (resource: DataciteResource) => {
  if (!resource.identifier || !resource.identifierType) return "";

  const prefix = resource.identifierType.toLowerCase();
  const type = RELATED_IDENTIFIER_TYPES[prefix];
  const attributes = {
    relatedIdentifierType: type ?? "URL",
    relationType: "HasPart",
    resourceTypeGeneral: resource.resourceType || "Other",
  };

  return element(
    "relatedIdentifier",
    type
      ? resource.identifier
      : `https://identifiers.org/${prefix}:${resource.identifier}`,
    attributes,
  );
};

export const buildDataciteXml = (input: DataciteInput): string => {
  const issued = isoDate(input.publishedOn);
  const start = input.startDate;
  const end = input.endDate ?? "";
  const year = issued ? issued.slice(0, 4) : String(new Date().getFullYear());

  const dates = [
    issued ? element("date", issued, { dateType: "Issued" }) : "",
    start
      ? element("date", `${start}/${end}`, {
          dateInformation: "Project period",
          dateType: "Coverage",
        })
      : "",
  ].filter(Boolean);

  const relatedIdentifiers = [
    element("relatedIdentifier", input.collectionDoi, {
      relatedIdentifierType: "DOI",
      relationType: "IsVersionOf",
    }),
    input.websiteUrl
      ? element("relatedIdentifier", input.websiteUrl, {
          relatedIdentifierType: "URL",
          relationType: "IsDocumentedBy",
        })
      : "",
    ...input.resources.map(relatedResourceXml),
  ].filter(Boolean);

  const fundingReferences = input.fundingReferences.map((funding) => {
    const parts = [
      element("funderName", funding.funderName),
      funding.funderIdentifier
        ? element("funderIdentifier", funding.funderIdentifier, {
            funderIdentifierType: funding.funderIdentifierType || "Other",
          })
        : "",
      funding.awardNumber ? element("awardNumber", funding.awardNumber) : "",
      funding.awardTitle ? element("awardTitle", funding.awardTitle) : "",
    ].filter(Boolean);

    return `<fundingReference>${parts.join("")}</fundingReference>`;
  });

  const lines = [
    `<?xml${attributeList({ version: "1.0", encoding: "UTF-8" })}?>`,
    `<resource${attributeList({
      xmlns: "http://datacite.org/schema/kernel-4",
      "xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance",
      "xsi:schemaLocation":
        "http://datacite.org/schema/kernel-4 https://schema.datacite.org/meta/kernel-4.5/metadata.xsd",
    })}>`,
    `  ${element("identifier", input.doi, { identifierType: "DOI" })}`,
    // DataCite requires at least one creator; :unav marks it as unavailable
    ...group(
      "creators",
      input.creators.length > 0
        ? input.creators.map(creatorXml)
        : [`<creator>${element("creatorName", ":unav")}</creator>`],
    ),
    ...group("titles", [element("title", input.title)]),
    `  ${element("publisher", input.publisher)}`,
    `  ${element("publicationYear", year)}`,
    `  ${element("resourceType", input.collectionTypeLabel, { resourceTypeGeneral: "Collection" })}`,
    ...group(
      "subjects",
      input.keywords.map((keyword) => element("subject", keyword)),
    ),
    ...group("dates", dates),
    `  ${element("version", input.version)}`,
    ...group(
      "rightsList",
      input.license
        ? [
            element("rights", input.license, {
              rightsIdentifier: input.license,
              rightsIdentifierScheme: "SPDX",
              rightsURI: `https://spdx.org/licenses/${input.license}.html`,
              schemeURI: "https://spdx.org/licenses/",
            }),
          ]
        : [],
    ),
    ...group(
      "descriptions",
      input.description
        ? [
            element("description", input.description, {
              descriptionType: "Abstract",
            }),
          ]
        : [],
    ),
    ...group("fundingReferences", fundingReferences),
    ...group("relatedIdentifiers", relatedIdentifiers),
    "</resource>",
  ];

  return `${lines.join("\n")}\n`;
};
