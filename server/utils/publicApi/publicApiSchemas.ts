import { z } from "zod";

/**
 * What the public API returns. The routes take their types from these schemas
 * and the OpenAPI document is built from them, so the two can't drift apart.
 * Descriptions are shown to people who use the API.
 */

const nullableString = z.string().nullable();

const careerSchema = z.array(
  z.object({
    text: z.string(),
    startDate: nullableString.describe("`2025` or `2025-03`"),
    endDate: nullableString.describe(
      "`2025` or `2025-03`. Null with a start date means ongoing",
    ),
  }),
);

export const publishedCollectionSchema = z.object({
  id: z.string().describe("The version, e.g. `v4`"),
  collectionId: z.string().describe("The collection, e.g. `c1`"),
  doi: nullableString.describe("This version's DOI, or null while it has none"),
  collectionDoi: nullableString.describe(
    "The DOI of the collection across all its versions, or null",
  ),
  type: z.string(),
  title: z.string(),
  description: z.string().describe("Markdown"),
  version: z.string(),
  publishedOn: nullableString,
  isLatestVersion: z.boolean(),
  changelog: z.string().describe("Markdown"),
  subject: z
    .object({
      identifier: z.string(),
      identifierType: z.string(),
      url: z.string().optional(),
    })
    .nullable()
    .describe("The person or organization the collection is about"),
  creators: z.array(
    z.object({
      name: z.string(),
      nameType: z.enum(["Personal", "Organizational"]),
      givenName: z.string(),
      familyName: z.string(),
      affiliation: z.string(),
      affiliationIdentifier: z
        .string()
        .describe("The affiliation's bare ROR ID, or empty"),
      identifier: z.string(),
      identifierType: z.string(),
    }),
  ),
  keywords: z.array(z.string()),
  license: z
    .object({ id: z.string(), url: z.string() })
    .nullable()
    .describe("An SPDX license"),
  websiteUrl: nullableString,
  startDate: nullableString.describe("`2025`, `2025-03` or `2025-03-01`"),
  endDate: nullableString,
  fundingReferences: z.array(
    z.object({
      funderName: z.string(),
      funderIdentifier: z.string(),
      funderIdentifierType: z.string(),
      awardNumber: z.string(),
      awardTitle: z.string(),
    }),
  ),
  education: careerSchema.describe(
    "The person's education, newest first. Empty for other collection types",
  ),
  positions: careerSchema.describe(
    "The person's professional positions, newest first. Empty for other collection types",
  ),
  resources: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      identifier: z.string(),
      identifierType: z
        .string()
        .describe("`url`, or an identifiers.org prefix such as `doi`"),
      resourceType: z.string().describe("A DataCite resourceTypeGeneral"),
      resourceSubType: nullableString,
      url: nullableString,
      versionLabel: nullableString,
    }),
  ),
  relations: z.object({
    external: z.array(
      z.object({
        resourceType: nullableString,
        sourceId: z.string(),
        target: z.string(),
        targetType: z.string(),
        targetUrl: nullableString,
        type: z.string().describe("A DataCite relationType"),
      }),
    ),
    internal: z.array(
      z.object({
        sourceId: z.string(),
        targetId: z.string(),
        type: z.string(),
      }),
    ),
  }),
  versions: z.array(
    z.object({
      id: z.string(),
      doi: nullableString,
      publishedOn: nullableString,
      url: z.string(),
      version: z.string(),
    }),
  ),
  links: z.object({
    datacite: z.string(),
    dataciteXml: z.string(),
    html: z.string(),
    roCrate: z.string(),
    self: z.string(),
  }),
});

export type PublishedCollection = z.infer<typeof publishedCollectionSchema>;

export const collectionSearchSchema = z.object({
  collections: z.array(
    z.object({
      id: z.string(),
      collectionId: z.string(),
      type: z.string(),
      title: z.string(),
      creators: z.array(z.string()),
      description: z.string(),
      keywords: z.array(z.string()),
      organization: z
        .object({ slug: z.string(), title: z.string() })
        .nullable(),
      publishedOn: nullableString,
      resourceCount: z.int(),
      url: z.string(),
      version: z.string(),
    }),
  ),
  count: z.int(),
  page: z.int(),
  pageSize: z.int(),
  totalPages: z.int(),
});

export type CollectionSearch = z.infer<typeof collectionSearchSchema>;
