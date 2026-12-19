/**
 * Collections the signed-in user has starred, most recently starred first.
 * Each shows its latest published version. Collections made private since
 * they were starred are left out: the user can no longer view them.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const stars = await prisma.starred.findMany({
    orderBy: { created: "desc" },
    select: {
      collection: {
        select: {
          id: true,
          imageUrl: true,
          Version: {
            orderBy: { created: "desc" },
            select: {
              id: true,
              name: true,
              type: true,
              collectionTitle: true,
              collectionDescription: true,
              creators: true,
              keywords: true,
              publishedOn: true,
            },
            take: 1,
            where: { published: true },
          },
          _count: { select: { Starred: true } },
        },
      },
      created: true,
    },
    where: {
      collection: { private: false },
      userId: session.user.id,
    },
  });

  return stars.flatMap(({ collection, created }) => {
    const version = collection.Version[0];

    // Nothing published to show
    if (!version) return [];

    return [
      {
        id: collection.id,
        type: version.type,
        creators: creatorNames(version.creators),
        description: version.collectionDescription,
        imageUrl: collection.imageUrl,
        keywords: version.keywords,
        publishedOn: version.publishedOn,
        starredOn: created,
        stars: collection._count.Starred,
        title: version.collectionTitle,
        versionName: version.name,
      },
    ];
  });
});

const creatorNames = (creators: unknown) =>
  (Array.isArray(creators) ? (creators as { creatorName?: string }[]) : [])
    .map((creator) => creator.creatorName)
    .filter((name): name is string => !!name);
