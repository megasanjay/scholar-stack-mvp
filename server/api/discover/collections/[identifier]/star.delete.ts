export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  const { identifier } = event.context.params as {
    identifier: string;
  };

  const collectionId = parseInt(identifier);

  // Only looks at the user's own stars, so it can't tell them whether an
  // unpublished collection exists
  const removed = await prisma.starred.deleteMany({
    where: { collectionId, userId },
  });

  if (removed.count === 0) {
    throw createError({
      message: "Star not found",
      statusCode: 404,
    });
  }

  return {
    statusCode: 200,
  };
});
