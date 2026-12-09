/**
 * Pending requests to move collections into this workspace.
 * Only owners and admins decide on them, so only they can list them.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  await workspaceMinAdminPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const moveRequests = await prisma.collectionMoveRequest.findMany({
    orderBy: { created: "desc" },
    select: {
      id: true,
      Collection: {
        select: {
          id: true,
          imageUrl: true,
          updated: true,
          Version: {
            orderBy: { created: "desc" },
            select: { collectionDescription: true, collectionTitle: true },
            take: 1,
          },
        },
      },
      created: true,
      fromWorkspace: { select: { id: true, title: true } },
      requester: {
        select: { emailAddress: true, familyName: true, givenName: true },
      },
    },
    where: { status: "pending", toWorkspaceId: workspaceid },
  });

  return moveRequests.map((moveRequest) => ({
    id: moveRequest.id,
    collection: {
      id: moveRequest.Collection.id,
      description:
        moveRequest.Collection.Version[0]?.collectionDescription ?? "",
      imageUrl: moveRequest.Collection.imageUrl,
      title: moveRequest.Collection.Version[0]?.collectionTitle ?? "",
      updated: moveRequest.Collection.updated.toISOString(),
    },
    created: moveRequest.created.toISOString(),
    fromWorkspace: moveRequest.fromWorkspace,
    requesterName: userDisplayName(moveRequest.requester),
  }));
});
