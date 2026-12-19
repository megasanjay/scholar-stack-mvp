// Not allowed in XML 1.0, even escaped. Pasted text sometimes has them
const INVALID_XML_CHARACTERS =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

const escapeXml = (value: string) =>
  value
    .replace(INVALID_XML_CHARACTERS, "")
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

const creatorXml = (creator: PublishedCollection["creators"][number]) => {
  const { nameType } = creator;
  const scheme =
    DATACITE_NAME_IDENTIFIER_SCHEMES[creator.identifierType.toUpperCase()];

  const parts = [
    element("creatorName", creator.name, { nameType }),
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
    creator.affiliation
      ? element(
          "affiliation",
          creator.affiliation,
          creator.affiliationIdentifier
            ? {
                affiliationIdentifier: rorUrl(creator.affiliationIdentifier),
                affiliationIdentifierScheme: "ROR",
                schemeURI: "https://ror.org",
              }
            : {},
        )
      : "",
  ].filter(Boolean);

  return `<creator>${parts.join("")}</creator>`;
};

const relatedResourceXml = (
  resource: PublishedCollection["resources"][number],
) => {
  const type = DATACITE_RELATED_IDENTIFIER_TYPES[resource.identifierType];
  const identifier = type ? resource.identifier : resource.url;

  if (!identifier) return "";

  const attributes = {
    relatedIdentifierType: type ?? "URL",
    relationType: "HasPart",
    resourceTypeGeneral: isValidResourceType(resource.resourceType)
      ? resource.resourceType
      : "Other",
  };

  return element("relatedIdentifier", identifier, attributes);
};

/**
 * A DataCite 4.7 record in XML, with the same details as buildDataciteJson:
 * change them together. DataCite expects a DOI as the identifier, but ours
 * aren't registered yet, so it's the version's URL for now.
 */
export const buildDataciteXml = (collection: PublishedCollection) => {
  const issued = collection.publishedOn?.slice(0, 10) ?? "";
  const start = collection.startDate ?? "";
  const end = collection.endDate ?? "";
  const year = (issued || new Date().toISOString()).slice(0, 4);

  const dates = [
    issued ? element("date", issued, { dateType: "Issued" }) : "",
    start || end
      ? element("date", `${start}/${end}`, {
          dateInformation: "Project period",
          dateType: "Coverage",
        })
      : "",
  ].filter(Boolean);

  const relatedIdentifiers = [
    element(
      "relatedIdentifier",
      `${SITE_URL}/view/${collection.collectionId}`,
      {
        relatedIdentifierType: "URL",
        relationType: "IsVersionOf",
        resourceTypeGeneral: "Collection",
      },
    ),
    collection.websiteUrl
      ? element("relatedIdentifier", collection.websiteUrl, {
          relatedIdentifierType: "URL",
          relationType: "IsDocumentedBy",
        })
      : "",
    ...collection.resources.map(relatedResourceXml),
  ].filter(Boolean);

  const fundingReferences = collection.fundingReferences.map((funding) => {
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
        "http://datacite.org/schema/kernel-4 https://schema.datacite.org/meta/kernel-4.7/metadata.xsd",
    })}>`,
    `  ${element("identifier", collection.links.html, { identifierType: "URL" })}`,
    // DataCite requires at least one creator; :unav marks it as unavailable
    ...group(
      "creators",
      collection.creators.length > 0
        ? collection.creators.map(creatorXml)
        : [`<creator>${element("creatorName", ":unav")}</creator>`],
    ),
    ...group("titles", [element("title", collection.title)]),
    `  ${element("publisher", "SciConnect")}`,
    `  ${element("publicationYear", year)}`,
    `  ${element("resourceType", dataciteCollectionType(collection.type), { resourceTypeGeneral: "Collection" })}`,
    ...group(
      "subjects",
      [...new Set(collection.keywords)].map((keyword) =>
        element("subject", keyword),
      ),
    ),
    ...group("dates", dates),
    `  ${element("version", collection.version)}`,
    ...group(
      "rightsList",
      collection.license
        ? [
            element("rights", collection.license.id, {
              rightsIdentifier: collection.license.id,
              rightsIdentifierScheme: "SPDX",
              rightsURI: collection.license.url,
              schemeURI: "https://spdx.org/licenses/",
            }),
          ]
        : [],
    ),
    ...group(
      "descriptions",
      collection.description
        ? [
            element("description", collection.description, {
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
