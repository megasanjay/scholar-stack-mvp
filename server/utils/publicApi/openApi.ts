import { z } from "zod";

const queryParameter = (
  name: string,
  description: string,
  schema: Record<string, unknown> = { type: "string" },
) => ({ name, description, in: "query", schema });

// Can be given more than once: ?type=project&type=person
const listParameter = (
  name: string,
  description: string,
  items: Record<string, unknown>,
) =>
  queryParameter(name, description, {
    items: { type: "string", ...items },
    type: "array",
  });

const identifierParameter = {
  name: "identifier",
  description:
    "The last part of a collection's public link. One starting with `c`, such as `c7`, gives the collection's latest published version. One starting with `v`, such as `v42`, always gives that same version. This isn't the version's name, such as `2026.38.0`.",
  in: "path",
  required: true,
  schema: { example: "c1", pattern: "^[cv][1-9][0-9]*$", type: "string" },
};

/** A zod schema as the JSON Schema that OpenAPI 3.1 uses */
const responseSchema = (schema: z.ZodType) => {
  const { $schema: _, ...jsonSchema } = z.toJSONSchema(schema, {
    // "output" would forbid extra fields, so adding one later would break
    // clients that validate
    io: "input",
    // Zod limits integers to what JavaScript can hold, which says nothing
    // about the API
    override: ({ jsonSchema: part }) => {
      if (part.minimum === Number.MIN_SAFE_INTEGER) delete part.minimum;
      if (part.maximum === Number.MAX_SAFE_INTEGER) delete part.maximum;
    },
  });

  return jsonSchema;
};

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

/**
 * Describes /api/v1. The JSON responses come from publicApiSchemas.ts. The paths
 * and parameters are written by hand: update them with the routes.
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
        description:
          "Every parameter is optional. A collection must match all the filters you give.",
        operationId: "searchCollections",
        parameters: [
          queryParameter(
            "q",
            "Words to search for, in any order and any case. Each one must appear somewhere in the title, description, keywords, creators or organization. Parts of words count, so `gen` finds `genomics`. Only the first 10 words are used.",
            { example: "retina atlas", maxLength: 200, type: "string" },
          ),
          listParameter(
            "type",
            "What the collection is about. Give more than one to get collections of any of these types.",
            { enum: ["project", "person", "organization", "other"] },
          ),
          listParameter(
            "keyword",
            "A whole keyword, in any case. Give more than one to get only collections that have all of them.",
            { example: "genomics" },
          ),
          listParameter(
            "license",
            "The license's SPDX identifier, with the same capital letters. Give more than one to get collections with any of them.",
            { example: "CC-BY-4.0" },
          ),
          listParameter(
            "org",
            "An organization's handle: the last part of its page's link, after `/org/`. Give more than one to get collections from any of them.",
            { example: "my-lab" },
          ),
          queryParameter(
            "sort",
            "The order of the results: `recent` or `oldest` by publication date, `title` from A to Z, or `stars` for the most starred first.",
            {
              default: "recent",
              enum: ["recent", "oldest", "title", "stars"],
              type: "string",
            },
          ),
          queryParameter(
            "page",
            "Which page of results to get. The response's `totalPages` says how many there are.",
            {
              default: 1,
              maximum: 10_000,
              minimum: 1,
              type: "integer",
            },
          ),
          queryParameter(
            "pageSize",
            "How many collections to put on each page, up to 100. Anything outside the range gives 50.",
            {
              default: 50,
              maximum: 100,
              minimum: 1,
              type: "integer",
            },
          ),
        ],
        responses: {
          200: ok(
            "One page of collections, each in its latest published version",
            "application/json",
            responseSchema(collectionSearchSchema),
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
      responseSchema(publishedCollectionSchema),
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
      { type: "string" },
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
