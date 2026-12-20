/**
 * Collections the signed-in user has starred, most recently starred first.
 * Each shows its latest published version.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  // The join leaves out collections with nothing published to show
  const stars = await kysely()
    .selectFrom("Starred")
    .innerJoin("Collection", "Collection.id", "Starred.collectionId")
    .innerJoinLateral(
      (eb) =>
        eb
          .selectFrom("Version")
          .whereRef("Version.collectionId", "=", "Collection.id")
          .where("Version.published", "=", true)
          .orderBy("Version.created", "desc")
          .limit(1)
          .select([
            "Version.name",
            "Version.type",
            "Version.collectionDescription",
            "Version.collectionTitle",
            "Version.creators",
            "Version.keywords",
            "Version.publishedOn",
          ])
          .as("latest"),
      (join) => join.onTrue(),
    )
    .where("Starred.userId", "=", session.user.id)
    .orderBy("Starred.created", "desc")
    .select([
      "Collection.id",
      "Collection.imageUrl",
      "Starred.created as starredOn",
      "latest.name",
      "latest.type",
      "latest.collectionDescription",
      "latest.collectionTitle",
      "latest.creators",
      "latest.keywords",
      "latest.publishedOn",
    ])
    .select((eb) =>
      eb
        .selectFrom("Starred as Star")
        .whereRef("Star.collectionId", "=", "Collection.id")
        .select((sub) => sub.fn.countAll<string>().as("count"))
        .as("stars"),
    )
    .execute();

  return stars.map((star) => ({
    id: star.id,
    type: star.type,
    title: star.collectionTitle,
    creators: creatorNames(star.creators),
    description: star.collectionDescription,
    imageUrl: star.imageUrl,
    keywords: star.keywords,
    publishedOn: star.publishedOn,
    starredOn: star.starredOn,
    // Postgres returns COUNT as bigint, which arrives as a string
    stars: Number(star.stars ?? 0),
    versionName: star.name,
  }));
});

const creatorNames = (creators: unknown) =>
  (Array.isArray(creators) ? (creators as { creatorName?: string }[]) : [])
    .map((creator) => creator.creatorName)
    .filter((name): name is string => !!name);
