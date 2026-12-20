/**
 * Public profile of an organization workspace, looked up by its slug.
 * No session needed: only published collections are returned.
 * A former slug answers with `redirect` set to the current one.
 */
export default defineEventHandler(
  async (event): Promise<APIResponseOrgProfile> => {
    const { slug: rawSlug } = event.context.params as { slug: string };

    const slug = normalizeWorkspaceSlug(rawSlug);

    if (workspaceSlugError(slug)) {
      throw createError({ statusCode: 404, statusMessage: "Org not found" });
    }

    const workspace = await prisma.workspace.findUnique({
      where: { slug, type: "organization" },
    });

    if (!workspace) {
      const redirect = await prisma.workspaceSlugRedirect.findUnique({
        include: { workspace: { select: { slug: true, type: true } } },
        where: { slug },
      });

      const target = redirect?.workspace;

      if (target?.slug && target.type === "organization") {
        return { redirect: target.slug };
      }

      throw createError({ statusCode: 404, statusMessage: "Org not found" });
    }

    // Each collection with its latest published version. Those without one
    // are left out by the join
    const collections = await kysely()
      .selectFrom("Collection")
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
              "Version.publishedOn",
            ])
            .as("latest"),
        (join) => join.onTrue(),
      )
      .where("Collection.workspaceId", "=", workspace.id)
      .orderBy("Collection.updated", "desc")
      .select([
        "Collection.id",
        "Collection.imageUrl",
        "latest.name",
        "latest.type",
        "latest.collectionDescription",
        "latest.collectionTitle",
        "latest.publishedOn",
      ])
      .execute();

    return {
      id: workspace.id,
      slug,
      title: workspace.title,
      collections: collections.map((collection) => ({
        id: collection.id,
        type: collection.type,
        title: collection.collectionTitle,
        description: collection.collectionDescription,
        imageUrl: collection.imageUrl,
        publishedOn: collection.publishedOn?.toISOString() ?? "",
        versionName: collection.name,
        views: fakeViewCount(collection.id),
      })),
      description: workspace.description,
      imageUrl: workspace.imageUrl,
    };
  },
);
