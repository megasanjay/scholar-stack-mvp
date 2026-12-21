export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const member = await prisma.workspaceMember.findFirst({
    select: { role: true },
    where: { userId, workspaceId: workspaceid },
  });

  // Only owners and admins decide on move requests, so only they see the count
  const pendingMoveRequestsCount =
    member && member.role !== "member"
      ? await prisma.collectionMoveRequest.count({
          where: { status: "pending", toWorkspaceId: workspaceid },
        })
      : 0;

  const workspace = await prisma.workspace.findUnique({
    include: { _count: { select: { WorkspaceMember: true } } },
    where: { id: workspaceid },
  });

  if (!workspace) {
    throw createError({
      statusCode: 404,
      statusMessage: "Workspace not found",
    });
  }

  // Each collection with its latest version. The latest published one is there
  // so the UI can tell a never-published draft apart from a published
  // collection with new edits
  const collections = await kysely()
    .selectFrom("Collection")
    .leftJoin("HiddenCollection", (join) =>
      join
        .onRef("HiddenCollection.collectionId", "=", "Collection.id")
        .on("HiddenCollection.userId", "=", userId),
    )
    .leftJoinLateral(
      (eb) =>
        eb
          .selectFrom("Version")
          .whereRef("Version.collectionId", "=", "Collection.id")
          .orderBy("Version.created", "desc")
          .limit(1)
          .select([
            "Version.id",
            "Version.name",
            "Version.changelog",
            "Version.collectionDescription",
            "Version.collectionTitle",
            "Version.created",
            "Version.published",
            "Version.publishedOn",
            "Version.updated",
          ])
          .as("latest"),
      (join) => join.onTrue(),
    )
    .where("Collection.workspaceId", "=", workspaceid)
    .orderBy("Collection.updated", "desc")
    .select([
      "Collection.id",
      "Collection.created",
      "Collection.imageUrl",
      "Collection.updated",
      "HiddenCollection.created as hiddenOn",
      "latest.id as versionId",
      "latest.name as versionName",
      "latest.changelog",
      "latest.collectionDescription",
      "latest.collectionTitle",
      "latest.created as versionCreated",
      "latest.published",
      "latest.publishedOn",
      "latest.updated as versionUpdated",
    ])
    .select((eb) =>
      eb
        .selectFrom("Version")
        .whereRef("Version.collectionId", "=", "Collection.id")
        .where("Version.published", "=", true)
        .orderBy("Version.created", "desc")
        .limit(1)
        .select("Version.name")
        .as("publishedVersionName"),
    )
    .execute();

  // Leave out collections that the user has hidden
  const visibleCollections = collections.filter(({ hiddenOn }) => !hiddenOn);

  const responseWorkspace: APIResponseWorkspace = {
    id: workspace.id,
    title: workspace.title,
    collections: visibleCollections.map((collection) => ({
      id: collection.id,
      title: collection.collectionTitle ?? "",
      created: collection.created.toISOString(),
      description: collection.collectionDescription ?? "",
      imageUrl: collection.imageUrl,
      publishedVersionName: collection.publishedVersionName,
      updated: collection.updated.toISOString(),
      version:
        collection.versionId === null
          ? null
          : {
              id: collection.versionId,
              name: collection.versionName ?? "",
              changelog: collection.changelog ?? "",
              collectionId: collection.id,
              created: collection.versionCreated?.toISOString() ?? "",
              published: collection.published ?? false,
              publishedOn: collection.publishedOn?.toISOString() ?? "",
              updated: collection.versionUpdated?.toISOString() ?? "",
            },
    })),
    description: workspace.description,
    imageUrl: workspace.imageUrl,
    hiddenCollectionsCount: collections.length - visibleCollections.length,
    pendingMoveRequestsCount,
    role: member?.role ?? "member",
    slug: workspace.slug,
    memberCount: workspace._count.WorkspaceMember,
    type: workspace.type,
  };

  return responseWorkspace;
});
