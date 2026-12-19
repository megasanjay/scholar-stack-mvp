const LIMIT = 50;

/**
 * The latest changes agents made in this workspace's collections. Every member
 * can view every collection in it, so every member can see these.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const activity = await prisma.activity.findMany({
    orderBy: { created: "desc" },
    select: {
      id: true,
      action: true,
      agentName: true,
      collection: {
        select: {
          id: true,
          Version: {
            orderBy: { created: "desc" },
            select: { collectionTitle: true },
            take: 1,
          },
        },
      },
      created: true,
      summary: true,
    },
    take: LIMIT,
    where: {
      agentName: { not: null },
      collection: { workspaceId: workspaceid },
    },
  });

  return activity.flatMap(({ collection, ...entry }) =>
    collection
      ? [
          {
            ...entry,
            collection: {
              id: collection.id,
              title:
                collection.Version[0]?.collectionTitle || "Untitled collection",
            },
          },
        ]
      : [],
  );
});
