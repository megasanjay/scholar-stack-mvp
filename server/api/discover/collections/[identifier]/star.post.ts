export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  const { identifier } = event.context.params as {
    identifier: string;
  };

  const collectionId = parseInt(identifier);

  // Same answer for an unpublished collection as for one that doesn't exist
  const collection = await prisma.collection.findUnique({
    select: { id: true },
    where: { id: collectionId, Version: { some: { published: true } } },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  // Starring twice, such as with a double click, changes nothing
  await prisma.starred.createMany({
    data: [{ collectionId, userId }],
    skipDuplicates: true,
  });

  return {
    statusCode: 200,
  };
});
