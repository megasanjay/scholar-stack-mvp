/**
 * Pending requests to move collections into this workspace.
 * Only owners and admins decide on them, so only they can list them.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  await workspaceMinAdminPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const moveRequests = await kysely()
    .selectFrom("CollectionMoveRequest as Request")
    .innerJoin("Collection", "Collection.id", "Request.collectionId")
    .innerJoin("Workspace as From", "From.id", "Request.fromWorkspaceId")
    .innerJoin("User as Requester", "Requester.id", "Request.requesterId")
    // Missing if the requester has stopped owning the source workspace
    .leftJoin("WorkspaceMember as SourceOwner", (join) =>
      join
        .onRef("SourceOwner.workspaceId", "=", "Request.fromWorkspaceId")
        .onRef("SourceOwner.userId", "=", "Request.requesterId")
        .on("SourceOwner.role", "=", "owner"),
    )
    .leftJoinLateral(
      (eb) =>
        eb
          .selectFrom("Version")
          .whereRef("Version.collectionId", "=", "Collection.id")
          .orderBy("Version.created", "desc")
          .limit(1)
          .select([
            "Version.collectionDescription as description",
            "Version.collectionTitle as title",
          ])
          .as("latest"),
      (join) => join.onTrue(),
    )
    .where("Request.status", "=", "pending")
    .where("Request.toWorkspaceId", "=", workspaceid)
    .orderBy("Request.created", "desc")
    .select([
      "Request.id",
      "Request.created",
      "Collection.id as collectionId",
      "Collection.imageUrl",
      "Collection.updated",
      "latest.description",
      "latest.title",
      "From.id as fromId",
      "From.title as fromTitle",
      "Requester.emailAddress",
      "Requester.familyName",
      "Requester.givenName",
      "SourceOwner.userId as sourceOwnerId",
    ])
    .execute();

  return moveRequests.map((moveRequest) => ({
    id: moveRequest.id,
    collection: {
      id: moveRequest.collectionId,
      title: moveRequest.title ?? "",
      description: moveRequest.description ?? "",
      imageUrl: moveRequest.imageUrl,
      updated: moveRequest.updated.toISOString(),
    },
    created: moveRequest.created.toISOString(),
    fromWorkspace: { id: moveRequest.fromId, title: moveRequest.fromTitle },
    requesterIsOwner: moveRequest.sourceOwnerId !== null,
    requesterName: userDisplayName(moveRequest),
  }));
});
