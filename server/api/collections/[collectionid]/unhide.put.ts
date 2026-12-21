/**
 * Show a collection the user hid on their dashboard again. Undoes hide.put.ts.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const userId = session.user.id;

  await collectionMinViewerPermission(event);

  const { collectionId } = await collectionContext(event);

  await prisma.hiddenCollection.deleteMany({
    where: { collectionId, userId },
  });

  return {
    message: "Collection unhidden",
    statusCode: 200,
  };
});
