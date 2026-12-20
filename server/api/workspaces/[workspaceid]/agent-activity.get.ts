const LIMIT = 50;

/**
 * The latest changes agents made in this workspace's collections. Every member
 * can view every collection in it, so every member can see these.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const activity = await kysely()
    .selectFrom("Activity")
    .innerJoin("Collection", "Collection.id", "Activity.collectionId")
    .where("Collection.workspaceId", "=", workspaceid)
    .where("Activity.agentName", "is not", null)
    .orderBy("Activity.created", "desc")
    .limit(LIMIT)
    .select([
      "Activity.id",
      "Activity.action",
      "Activity.agentName",
      "Activity.created",
      "Activity.summary",
      "Collection.id as collectionId",
    ])
    // The title of the collection's latest version
    .select((eb) =>
      eb
        .selectFrom("Version")
        .whereRef("Version.collectionId", "=", "Collection.id")
        .orderBy("Version.created", "desc")
        .limit(1)
        .select("Version.collectionTitle")
        .as("collectionTitle"),
    )
    .execute();

  return activity.map(({ collectionId, collectionTitle, ...entry }) => ({
    ...entry,
    collection: {
      id: collectionId,
      title: collectionTitle || "Untitled collection",
    },
  }));
});
