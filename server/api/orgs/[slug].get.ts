/**
 * Public profile of an organization workspace, looked up by its slug.
 * No session needed: only public, published collections are returned.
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

    const collections = await prisma.collection.findMany({
      include: {
        Version: {
          orderBy: { created: "desc" },
          take: 1,
          where: { published: true },
        },
      },
      orderBy: { updated: "desc" },
      where: {
        private: false,
        Version: { some: { published: true } },
        workspaceId: workspace.id,
      },
    });

    return {
      id: workspace.id,
      slug,
      title: workspace.title,
      collections: collections.map((collection) => {
        const version = collection.Version[0]!;

        return {
          id: collection.id,
          type: collection.type,
          title: version.collectionTitle,
          description: version.collectionDescription,
          imageUrl: collection.imageUrl,
          publishedOn: version.publishedOn?.toISOString() ?? "",
          versionName: version.name,
          views: fakeViewCount(collection.id),
        };
      }),
      description: workspace.description,
      imageUrl: workspace.imageUrl,
    };
  },
);
