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

  const collections = await prisma.collection.findMany({
    include: {
      CollectionAccess: true,
      Version: {
        orderBy: { created: "desc" },
        take: 1,
      },
    },
    orderBy: {
      updated: "desc",
    },
    where: {
      workspaceId: workspaceid,
    },
  });

  // Remove collections that the user has hidden
  const visibleCollections = collections.filter((collection) => {
    const collectionAccess = collection.CollectionAccess.find(
      (access) => access.userId === userId,
    );

    return !collectionAccess?.hidden;
  });

  const hiddenCollections = collections.filter((collection) => {
    const collectionAccess = collection.CollectionAccess.find(
      (access) => access.userId === userId,
    );

    return collectionAccess?.hidden;
  });

  // Latest published version of each visible collection, so the UI can tell
  // a never-published draft apart from a published collection with new edits
  const publishedVersions = await prisma.version.findMany({
    distinct: ["collectionId"],
    orderBy: { created: "desc" },
    select: { collectionId: true, name: true },
    where: {
      collectionId: { in: visibleCollections.map((c) => c.id) },
      published: true,
    },
  });

  const publishedVersionNames = new Map(
    publishedVersions.map((version) => [version.collectionId, version.name]),
  );

  const responseWorkspace: APIResponseWorkspace = {
    id: workspace.id,
    title: workspace.title,
    collections: visibleCollections.map((collection) => ({
      id: collection.id,
      title: collection.Version[0] ? collection.Version[0].collectionTitle : "",
      created: collection.created.toISOString(),
      description: collection.Version[0]
        ? collection.Version[0].collectionDescription
        : "",
      imageUrl: collection.imageUrl,
      publishedVersionName: publishedVersionNames.get(collection.id) ?? null,
      updated: collection.updated.toISOString(),
      version: collection.Version[0]
        ? {
            id: collection.Version[0].id,
            name: collection.Version[0].name,
            changelog: collection.Version[0].changelog,
            collectionId: collection.Version[0].collectionId,
            created: collection.Version[0].created.toISOString(),
            published: collection.Version[0].published,
            publishedOn: collection.Version[0].publishedOn
              ? collection.Version[0].publishedOn.toISOString()
              : "",
            updated: collection.Version[0].updated.toISOString(),
          }
        : null,
    })),
    description: workspace.description,
    imageUrl: workspace.imageUrl,
    hiddenCollectionsCount: hiddenCollections.length || 0,
    pendingMoveRequestsCount,
    role: member?.role ?? "member",
    slug: workspace.slug,
    memberCount: workspace._count.WorkspaceMember,
    type: workspace.type,
  };

  return responseWorkspace;
});
