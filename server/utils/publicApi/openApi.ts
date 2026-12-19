const queryParameter = (
  name: string,
  description: string,
  schema: Record<string, unknown> = { type: "string" },
) => ({ name, description, in: "query", schema });

// Can be given more than once: ?type=project&type=person
const listParameter = (name: string, description: string) =>
  queryParameter(name, `${description} Can be repeated.`, {
    items: { type: "string" },
    type: "array",
  });

const identifierParameter = {
  name: "identifier",
  description:
    "`c` and a collection number for its latest published version, or `v` and a version number for that exact version",
  in: "path",
  required: true,
  schema: { example: "c1", pattern: "^[cv][1-9][0-9]*$", type: "string" },
};

const string = { type: "string" };
const nullableString = { type: ["string", "null"] };
const strings = { items: string, type: "array" };

const object = (properties: Record<string, unknown>) => ({
  properties,
  type: "object",
});

const list = (properties: Record<string, unknown>) => ({
  items: object(properties),
  type: "array",
});

const ok = (description: string, type: string, schema: unknown) => ({
  content: { [type]: { schema } },
  description,
});

const tooManyRequests = {
  description:
    "Too many requests. Wait for the number of seconds in `Retry-After`",
};

const versionRoute = (
  operationId: string,
  summary: string,
  type: string,
  schema: unknown,
) => ({
  get: {
    operationId,
    parameters: [identifierParameter],
    responses: {
      200: ok(summary, type, schema),
      404: { description: "Not found, not published, or private" },
      429: tooManyRequests,
    },
    summary,
  },
});

const COLLECTION = object({
  id: { description: "The version, e.g. `v4`", type: "string" },
  collectionId: { description: "The collection, e.g. `c1`", type: "string" },
  doi: {
    description: "This version's DOI, or null while it has none",
    type: ["string", "null"],
  },
  collectionDoi: {
    description: "The DOI of the collection across all its versions, or null",
    type: ["string", "null"],
  },
  type: string,
  title: string,
  description: { description: "Markdown", type: "string" },
  version: string,
  publishedOn: nullableString,
  isLatestVersion: { type: "boolean" },
  changelog: { description: "Markdown", type: "string" },
  subject: {
    description: "The person or organization the collection is about",
    properties: { identifier: string, identifierType: string, url: string },
    type: ["object", "null"],
  },
  creators: list({
    name: string,
    nameType: { enum: ["Personal", "Organizational"], type: "string" },
    givenName: string,
    familyName: string,
    affiliation: string,
    affiliationIdentifier: {
      description: "The affiliation's bare ROR ID, or empty",
      type: "string",
    },
    identifier: string,
    identifierType: string,
  }),
  keywords: strings,
  license: {
    description: "An SPDX license",
    properties: { id: string, url: string },
    type: ["object", "null"],
  },
  websiteUrl: nullableString,
  startDate: {
    description: "`2025`, `2025-03` or `2025-03-01`",
    type: ["string", "null"],
  },
  endDate: nullableString,
  fundingReferences: list({
    funderName: string,
    funderIdentifier: string,
    funderIdentifierType: string,
    awardNumber: string,
    awardTitle: string,
  }),
  resources: list({
    id: string,
    title: string,
    description: string,
    identifier: string,
    identifierType: {
      description: "`url`, or an identifiers.org prefix such as `doi`",
      type: "string",
    },
    resourceType: {
      description: "A DataCite resourceTypeGeneral",
      type: "string",
    },
    resourceSubType: nullableString,
    url: nullableString,
    versionLabel: nullableString,
  }),
  relations: object({
    external: list({
      resourceType: nullableString,
      sourceId: string,
      target: string,
      targetType: string,
      targetUrl: nullableString,
      type: { description: "A DataCite relationType", type: "string" },
    }),
    internal: list({ sourceId: string, targetId: string, type: string }),
  }),
  versions: list({
    id: string,
    doi: nullableString,
    publishedOn: nullableString,
    url: string,
    version: string,
  }),
  links: object({
    datacite: string,
    dataciteXml: string,
    html: string,
    roCrate: string,
    self: string,
  }),
});

/**
 * Describes /api/v1. Written by hand: update it with the routes and with
 * getPublishedCollection.
 */
export const openApiDocument = () => ({
  info: {
    description:
      "Read published collections of research outputs. No account or token is needed. Limited to 120 requests a minute.",
    title: "SciConnect public API",
    version: "1.0.0",
  },
  openapi: "3.1.0",
  paths: {
    "/api/v1/collections": {
      get: {
        operationId: "searchCollections",
        parameters: [
          queryParameter(
            "q",
            "Words that must all appear in the title, description, keywords, creators or organization.",
          ),
          listParameter(
            "type",
            "Collection type: person, project, organization or other.",
          ),
          listParameter("keyword", "Must have all of these, in any case."),
          listParameter("license", "SPDX license identifier."),
          listParameter(
            "org",
            "An organization's handle, as in /org/{handle}.",
          ),
          queryParameter("sort", "Order of the results.", {
            default: "recent",
            enum: ["recent", "oldest", "title", "stars"],
            type: "string",
          }),
          queryParameter("page", "Page number.", {
            default: 1,
            maximum: 10_000,
            minimum: 1,
            type: "integer",
          }),
          queryParameter("pageSize", "Collections per page.", {
            default: 50,
            maximum: 100,
            minimum: 1,
            type: "integer",
          }),
        ],
        responses: {
          200: ok(
            "One page of collections, each in its latest published version",
            "application/json",
            object({
              collections: list({
                id: string,
                collectionId: string,
                type: string,
                title: string,
                creators: strings,
                description: string,
                keywords: strings,
                organization: {
                  properties: { slug: string, title: string },
                  type: ["object", "null"],
                },
                publishedOn: nullableString,
                resourceCount: { type: "integer" },
                url: string,
                version: string,
              }),
              count: { type: "integer" },
              page: { type: "integer" },
              pageSize: { type: "integer" },
              totalPages: { type: "integer" },
            }),
          ),
          400: { description: "Invalid query" },
          429: tooManyRequests,
        },
        summary: "Search published collections",
      },
    },
    "/api/v1/collections/{identifier}": versionRoute(
      "getCollection",
      "A published version, with its resources and relations",
      "application/json",
      COLLECTION,
    ),
    "/api/v1/collections/{identifier}/datacite": versionRoute(
      "getCollectionDatacite",
      "A published version as a DataCite JSON record",
      "application/vnd.datacite.datacite+json",
      { type: "object" },
    ),
    "/api/v1/collections/{identifier}/datacite.xml": versionRoute(
      "getCollectionDataciteXml",
      "A published version as a DataCite XML record",
      "application/xml",
      string,
    ),
    "/api/v1/collections/{identifier}/ro-crate": versionRoute(
      "getCollectionRoCrate",
      "A published version as an RO-Crate 1.3 metadata document",
      "application/ld+json",
      { type: "object" },
    ),
  },
  servers: [{ url: SITE_URL }],
});
