export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  await collectionMinViewerPermission(event);

  const { collectionid, resourceid } = event.context.params as {
    collectionid: string;
    resourceid: string;
  };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      statusCode: 404,
      statusMessage: "Collection not found",
    });
  }

  // get the latest version of the collection
  const version = await prisma.version.findFirst({
    include: {
      ExternalRelation: true,
      InternalRelation: {
        include: {
          source: {
            select: { id: true, action: true, resourceType: true, title: true },
          },
          target: {
            select: { id: true, action: true, resourceType: true, title: true },
          },
        },
      },
    },
    where: {
      collectionId,
      published: false,
    },
  });

  if (!version) {
    throw createError({
      statusCode: 404,
      statusMessage: "No version found",
    });
  }

  const resource = await prisma.resource.findUnique({
    where: {
      id: resourceid,
      versionId: version.id,
    },
  });

  if (!resource) {
    throw createError({
      statusCode: 404,
      statusMessage: "Resource not found",
    });
  }

  const internalRelations = version.InternalRelation.filter(
    (relation) =>
      relation.sourceId === resourceid || relation.targetId === resourceid,
  );

  const externalRelations = version.ExternalRelation.filter(
    (relation) => relation.sourceId === resourceid,
  );

  // check if the resource has any relations with the `IsNewVersionOf`, `IsPreviousVersionOf` or `IsVersionOf` type
  const versionLabelIsRequired =
    internalRelations.some(
      (relation) =>
        relation.type === "IsNewVersionOf" ||
        relation.type === "IsPreviousVersionOf" ||
        relation.type === "IsVersionOf",
    ) ||
    externalRelations.some(
      (relation) =>
        relation.type === "IsVersionOf" ||
        relation.type === "IsNewVersionOf" ||
        relation.type === "IsPreviousVersionOf",
    );

  // Relations shown on the resource page, from this resource's point of view.
  // Relations marked for deletion are left out.
  const relations = {
    external: externalRelations
      .filter((relation) => relation.action !== "delete")
      .map((relation) => ({
        id: relation.id,
        action: relation.action,
        resourceType: relation.resourceType,
        target: relation.target,
        targetType: relation.targetType,
        type: relation.type,
      })),
    internal: internalRelations
      .filter((relation) => relation.action !== "delete")
      .map((relation) => {
        const outgoing = relation.sourceId === resourceid;
        const other = outgoing ? relation.target : relation.source;

        return {
          id: relation.id,
          action: relation.action,
          direction: outgoing ? ("outgoing" as const) : ("incoming" as const),
          resource: other,
          type: relation.type,
        };
      }),
  };

  // Other versions of this resource in the same draft: the one it is a new
  // version of, and any that are new versions of it.
  const lineageSelect = {
    id: true,
    action: true,
    title: true,
    versionLabel: true,
  };

  const [previousVersion, nextVersions] = await Promise.all([
    resource.lineageId
      ? prisma.resource.findFirst({
          select: lineageSelect,
          where: { canonicalId: resource.lineageId, versionId: version.id },
        })
      : null,
    prisma.resource.findMany({
      select: lineageSelect,
      where: { lineageId: resource.canonicalId, versionId: version.id },
    }),
  ]);

  return {
    ...resource,
    lineage: { nextVersions, previousVersion },
    relations,
    versionLabelIsRequired,
  };
});
