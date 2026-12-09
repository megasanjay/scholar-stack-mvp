/**
 * The collection's pending move request, if any, for its settings page
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  await collectionMinAdminPermission(event);

  const { collectionId } = await collectionContext(event);

  const moveRequest = await prisma.collectionMoveRequest.findFirst({
    select: {
      id: true,
      created: true,
      requester: {
        select: { emailAddress: true, familyName: true, givenName: true },
      },
      toWorkspace: { select: { id: true, title: true } },
    },
    where: { collectionId, status: "pending" },
  });

  if (!moveRequest) {
    return { moveRequest: null };
  }

  return {
    moveRequest: {
      id: moveRequest.id,
      created: moveRequest.created.toISOString(),
      requesterName: userDisplayName(moveRequest.requester),
      toWorkspace: moveRequest.toWorkspace,
    },
  };
});
