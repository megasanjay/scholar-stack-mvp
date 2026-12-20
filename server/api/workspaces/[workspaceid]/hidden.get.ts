export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const collections = await kysely()
    .selectFrom("Collection")
    .innerJoin(
      "CollectionAccess",
      "CollectionAccess.collectionId",
      "Collection.id",
    )
    // Latest version of each collection
    .leftJoinLateral(
      (eb) =>
        eb
          .selectFrom("Version")
          .whereRef("Version.collectionId", "=", "Collection.id")
          .orderBy("Version.created", "desc")
          .limit(1)
          .select([
            "Version.collectionDescription as description",
            "Version.collectionTitle as title",
          ])
          .as("latest"),
      (join) => join.onTrue(),
    )
    .where("Collection.workspaceId", "=", workspaceid)
    .where("CollectionAccess.userId", "=", userId)
    .where("CollectionAccess.hidden", "=", true)
    .orderBy("Collection.updated", "desc")
    .select([
      "Collection.id",
      "Collection.imageUrl",
      "Collection.updated",
      "latest.description",
      "latest.title",
    ])
    .execute();

  return collections.map((collection) => ({
    ...collection,
    title: collection.title ?? "",
    description: collection.description ?? "",
  }));
});
