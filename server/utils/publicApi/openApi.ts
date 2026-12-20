import { z } from "zod";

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
