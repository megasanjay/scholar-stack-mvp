export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const collections = await prisma.collection.findMany({
    include: {
      // get the latest version of the collection
      Version: {
        select: {
          collectionTitle: true,
          collectionDescription: true,
        },
        orderBy: { created: "desc" },
        take: 1,
      },
    },
    orderBy: {
      updated: "desc",
    },
    where: {
      CollectionAccess: {
        some: {
          hidden: true,
          userId,
        },
      },
      workspaceId: workspaceid,
    },
  });

  return collections || [];
});
