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

  const starred = await prisma.starred.findFirst({
    where: {
      collectionId,
      userId,
    },
  });

  if (starred) {
    return {
      statusCode: 200,
    };
  }

  await prisma.starred.create({
    data: {
      collectionId,
      userId,
    },
  });

  return {
    statusCode: 200,
  };
});
