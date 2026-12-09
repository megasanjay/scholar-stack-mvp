/**
 * Show a collection the user hid on their dashboard again. Undoes hide.put.ts.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const userId = session.user.id;

  await collectionMinViewerPermission(event);

  const { collectionId } = await collectionContext(event);

  await prisma.$transaction([
    // A viewer row exists only to hold the hidden flag, so drop it
    prisma.collectionAccess.deleteMany({
      where: { collectionId, hidden: true, role: "viewer", userId },
    }),
    // Admins and editors keep their row and role
    prisma.collectionAccess.updateMany({
      data: { hidden: false },
      where: { collectionId, hidden: true, userId },
    }),
  ]);

  return {
    message: "Collection unhidden",
    statusCode: 200,
  };
});
