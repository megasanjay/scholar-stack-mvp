import { sql, type SqlBool } from "kysely";
import { z } from "zod";

// As many as the command palette shows in one group
const MAX_RESULTS = 12;

const querySchema = z.object({
  q: z.string().trim().max(200).catch(""),
});

/**
 * Resources whose title or collection title has every word of `q`, in the
 * latest version of the collections the signed-in user can view. Searched here
 * and not on the client, as there can be too many to send.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { q } = await getValidatedQuery(event, querySchema.parse);

  const patterns = q.split(/\s+/).filter(Boolean).slice(0, 10).map(likePattern);

  if (patterns.length === 0) return [];

  const inTitle = sql<SqlBool>`${sql.ref("Resource.title")} ILIKE ALL(ARRAY[${sql.join(patterns)}]::text[])`;

  let query = kysely()
    .selectFrom(searchableCollections(session.user.id).as("visible"))
    .innerJoin("Resource", "Resource.versionId", "visible.versionId")
    // Resources staged for deletion in the draft are on their way out.
    // `!=` alone would also drop those without an action
    .where((eb) =>
      eb.or([
        eb("Resource.action", "is", null),
        eb("Resource.action", "!=", "delete"),
      ]),
    );

  for (const pattern of patterns) {
    query = query.where((eb) =>
      eb.or([
        eb("Resource.title", "ilike", pattern),
        eb("visible.collectionTitle", "ilike", pattern),
      ]),
    );
  }

  const resources = await query
    // Otherwise a match on a collection's title could fill the list with its
    // resources and hide better ones
    .orderBy(inTitle, "desc")
    .orderBy("visible.updated", "desc")
    .orderBy("Resource.title")
    .orderBy("Resource.id")
    .limit(MAX_RESULTS)
    .select([
      "Resource.id",
      "Resource.title",
      "visible.id as collectionId",
      "visible.collectionTitle",
    ])
    .execute();

  return resources.map((resource) => ({
    id: resource.id,
    title: resource.title || "Untitled resource",
    collectionId: resource.collectionId,
    collectionTitle: resource.collectionTitle || "Untitled collection",
  }));
});
