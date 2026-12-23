import { type Expression, type SqlBool, sql } from "kysely";
import { z } from "zod";

/**
 * Public catalog: one entry per public collection, showing its latest
 * published version. Supports free-text search, faceted filters and sorting.
 * Used by the catalog page and by the public API (/api/v1/collections).
 */

const FACET_KEYWORD_LIMIT = 20;

const SORTS = ["recent", "oldest", "title", "stars"] as const;

// Accept `?type=a&type=b` as well as a single `?type=a`
const stringList = z.preprocess(
  (value) => (value === undefined ? [] : [value].flat()),
  z.array(z.string().trim().min(1).max(100)).max(20),
);

export const catalogQuerySchema = z.object({
  keyword: stringList,
  license: stringList,
  org: stringList,
  page: z.coerce.number().int().positive().max(10_000).catch(1),
  q: z.string().trim().max(200).catch(""),
  sort: z.enum(SORTS).catch("recent"),
  type: stringList,
});

type CatalogQuery = z.infer<typeof catalogQuerySchema>;
type Filter = "keyword" | "license" | "org" | "q" | "type";

// Escape LIKE wildcards so user text matches literally
export const likePattern = (text: string) =>
  `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

const conditions = (query: CatalogQuery, except?: Filter) => {
  const where: Expression<SqlBool>[] = [];

  if (except !== "q") {
    // Every word must appear somewhere in the searchable text
    for (const word of query.q.split(/\s+/).filter(Boolean).slice(0, 10)) {
      where.push(
        sql<SqlBool>`${sql.ref("latest.searchText")} ILIKE ${likePattern(word)}`,
      );
    }
  }

  if (except !== "type" && query.type.length) {
    where.push(
      sql<SqlBool>`${sql.ref("latest.type")} IN (${sql.join(query.type)})`,
    );
  }

  if (except !== "license" && query.license.length) {
    where.push(
      sql<SqlBool>`${sql.ref("latest.license")} IN (${sql.join(query.license)})`,
    );
  }

  if (except !== "org" && query.org.length) {
    where.push(
      sql<SqlBool>`${sql.ref("latest.orgSlug")} IN (${sql.join(query.org)})`,
    );
  }

  // Keywords narrow: a collection must carry all of the selected ones.
  // Authors type them freely, so letter case is ignored.
  if (except !== "keyword") {
    for (const keyword of query.keyword) {
      where.push(
        sql<SqlBool>`EXISTS (
          SELECT 1 FROM unnest(${sql.ref("latest.keywords")}) AS kw
          WHERE lower(kw) = lower(${keyword}::text)
        )`,
      );
    }
  }

  return where;
};

const catalog = () =>
  kysely().with("latest", (db) =>
    db
      .selectFrom("Version")
      .innerJoin("Collection", "Collection.id", "Version.collectionId")
      .innerJoin("Workspace", "Workspace.id", "Collection.workspaceId")
      .where("Version.published", "=", true)
      // Latest published version of each collection
      .distinctOn("Version.collectionId")
      .orderBy("Version.collectionId")
      .orderBy("Version.created", "desc")
      .select([
        "Version.id as versionId",
        "Version.collectionId",
        "Version.collectionTitle as title",
        "Version.collectionDescription as description",
        "Version.name as versionName",
        "Version.creators",
        "Version.keywords",
        "Version.publishedOn",
        "Version.type",
        "Collection.imageUrl",
      ])
      .select((eb) => [
        // Left out where the type hides it, so it can't be filtered on either
        sql<string>`CASE WHEN ${eb.ref("Version.type")} IN (${sql.join(TYPES_WITHOUT_LICENSE)}) THEN '' ELSE ${eb.ref("Version.license")} END`.as(
          "license",
        ),
        // Only organizations with a public handle have a page to link to
        sql<
          string | null
        >`CASE WHEN ${eb.ref("Workspace.type")} = 'organization' THEN ${eb.ref("Workspace.slug")} END`.as(
          "orgSlug",
        ),
        sql<
          string | null
        >`CASE WHEN ${eb.ref("Workspace.type")} = 'organization' AND ${eb.ref("Workspace.slug")} IS NOT NULL THEN ${eb.ref("Workspace.title")} END`.as(
          "orgTitle",
        ),
        eb
          .selectFrom("Starred")
          .whereRef("Starred.collectionId", "=", "Version.collectionId")
          .select((sub) => sub.fn.countAll<string>().as("count"))
          .as("stars"),
        eb
          .selectFrom("Resource")
          .whereRef("Resource.versionId", "=", "Version.id")
          .select((sub) => sub.fn.countAll<string>().as("count"))
          .as("resourceCount"),
        // Title, description, keywords, creator names and org in one string
        sql<string>`concat_ws(' ',
          ${eb.ref("Version.collectionTitle")},
          ${eb.ref("Version.collectionDescription")},
          array_to_string(${eb.ref("Version.keywords")}, ' '),
          (
            SELECT string_agg(creator->>'creatorName', ' ')
            FROM jsonb_array_elements(
              CASE WHEN jsonb_typeof(${eb.ref("Version.creators")}::jsonb) = 'array'
                THEN ${eb.ref("Version.creators")}::jsonb ELSE '[]'::jsonb END
            ) AS creator
          ),
          CASE WHEN ${eb.ref("Workspace.type")} = 'organization' THEN ${eb.ref("Workspace.title")} END
        )`.as("searchText"),
      ]),
  );

const filtered = (query: CatalogQuery, except?: Filter) => {
  let builder = catalog().selectFrom("latest");

  for (const condition of conditions(query, except)) {
    builder = builder.where(condition);
  }

  return builder;
};

// Postgres returns COUNT as bigint, which arrives as a string
const facetRows = (
  rows: {
    count: bigint | number | string;
    label?: null | string;
    value: null | string;
  }[],
) =>
  rows
    .filter((row): row is typeof row & { value: string } => !!row.value)
    .map((row) => ({
      count: Number(row.count),
      label: row.label ?? undefined,
      value: row.value,
    }));

const creatorNames = (creators: unknown) =>
  (Array.isArray(creators) ? (creators as { creatorName?: string }[]) : [])
    .map((creator) => creator.creatorName)
    .filter((name): name is string => !!name);

/** One page of the catalog, and how many collections match in all */
export const searchCatalog = async (query: CatalogQuery, pageSize: number) => {
  let rowsQuery = filtered(query).select([
    "latest.collectionId",
    "latest.versionId",
    "latest.title",
    "latest.description",
    "latest.versionName",
    "latest.creators",
    "latest.keywords",
    "latest.license",
    "latest.publishedOn",
    "latest.type",
    "latest.imageUrl",
    "latest.orgSlug",
    "latest.orgTitle",
    "latest.stars",
    "latest.resourceCount",
  ]);

  switch (query.sort) {
    case "oldest":
      rowsQuery = rowsQuery.orderBy("latest.publishedOn", "asc");
      break;
    case "stars":
      rowsQuery = rowsQuery
        .orderBy(sql`${sql.ref("latest.stars")}::int`, "desc")
        .orderBy("latest.publishedOn", "desc");
      break;
    case "title":
      rowsQuery = rowsQuery.orderBy(
        sql`lower(${sql.ref("latest.title")})`,
        "asc",
      );
      break;
    default:
      rowsQuery = rowsQuery.orderBy("latest.publishedOn", "desc");
  }

  rowsQuery = rowsQuery
    .orderBy("latest.collectionId", "desc")
    .limit(pageSize)
    .offset((query.page - 1) * pageSize);

  const [rows, total] = await Promise.all([
    rowsQuery.execute(),

    filtered(query)
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .executeTakeFirst(),
  ]);

  const count = Number(total?.count ?? 0);

  return {
    collections: rows.map((row) => ({
      id: row.collectionId,
      type: row.type,
      creators: creatorNames(row.creators),
      description: row.description,
      imageUrl: row.imageUrl,
      keywords: row.keywords,
      license: row.license,
      org: row.orgSlug
        ? { slug: row.orgSlug, title: row.orgTitle ?? "" }
        : null,
      publishedOn: row.publishedOn,
      resourceCount: Number(row.resourceCount ?? 0),
      stars: Number(row.stars ?? 0),
      title: row.title,
      versionId: row.versionId,
      versionName: row.versionName,
    })),
    count,
    page: query.page,
    pageSize,
    totalPages: Math.ceil(count / pageSize),
  };
};

/**
 * How many collections each filter option would show. Counts for a filter
 * ignore that filter's own selection, so the options stay visible while the
 * user picks more than one.
 */
export const catalogFacets = async (query: CatalogQuery) => {
  const [types, licenses, orgs, keywords] = await Promise.all([
    filtered(query, "type")
      .select((eb) => [
        "latest.type as value",
        eb.fn.countAll<string>().as("count"),
      ])
      .groupBy("latest.type")
      .orderBy("count", "desc")
      .execute(),

    filtered(query, "license")
      .where("latest.license", "!=", "")
      .select((eb) => [
        "latest.license as value",
        eb.fn.countAll<string>().as("count"),
      ])
      .groupBy("latest.license")
      .orderBy("count", "desc")
      .execute(),

    filtered(query, "org")
      .where("latest.orgSlug", "is not", null)
      .select((eb) => [
        "latest.orgSlug as value",
        "latest.orgTitle as label",
        eb.fn.countAll<string>().as("count"),
      ])
      .groupBy(["latest.orgSlug", "latest.orgTitle"])
      .orderBy("count", "desc")
      .execute(),

    // Keywords refine the current results, so count within them. Spellings that
    // differ only by case are one option, labelled with the most common one.
    kysely()
      .selectFrom(
        filtered(query)
          .select([
            "latest.collectionId",
            sql<string>`unnest(${sql.ref("latest.keywords")})`.as("keyword"),
          ])
          .as("k"),
      )
      .select((eb) => [
        sql<string>`mode() WITHIN GROUP (ORDER BY ${eb.ref("k.keyword")})`.as(
          "value",
        ),
        eb.fn.count<string>("k.collectionId").distinct().as("count"),
      ])
      .groupBy(sql`lower(${sql.ref("k.keyword")})`)
      .orderBy("count", "desc")
      .orderBy("value")
      .limit(FACET_KEYWORD_LIMIT)
      .execute(),
  ]);

  return {
    keywords: facetRows(keywords),
    licenses: facetRows(licenses),
    orgs: facetRows(orgs),
    types: facetRows(types),
  };
};
