import { z } from "zod";

export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);

  const bodySchema = z
    .object({
      title: z.string().min(1).max(MAX_RESOURCE_TITLE_LENGTH),
      description: z.string().max(MAX_RESOURCE_DESCRIPTION_LENGTH),
      identifier: z.string().min(1),
      identifierType: z.string().min(1),
      resourceSubType: z.string().optional(),
      resourceType: z.string().refine(isValidResourceType),
      versionLabel: z.string().max(MAX_VERSION_LABEL_LENGTH),
    })
    .strict()
    // A sub type is optional, but when given it must sit under the type
    .refine(
      (b) =>
        !b.resourceSubType ||
        isValidResourceSubType(b.resourceType, b.resourceSubType),
      { message: "Sub type does not belong to the resource type" },
    );

  const body = await readBody(event);

  // Check if the body is present
  if (!body) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields",
    });
  }

  // Check if the body is valid
  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "The provided parameters are invalid",
    });
  }

  const identifierError = validateIdentifier(
    parsedBody.data.identifierType,
    parsedBody.data.identifier,
  );

  if (identifierError) {
    throw createError({
      statusMessage: identifierError,
      statusCode: 400,
    });
  }

  await collectionMinEditorPermission(event);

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
      Resource: true,
    },
    where: { collectionId, published: false },
  });

  // if there is no version return an error
  if (!version) {
    throw createError({
      statusCode: 404,
      statusMessage: "No draft version found",
    });
  }

  // Check if the resource exists in the draft version
  const resource = version.Resource.find((r) => r.id === resourceid);

  if (!resource) {
    throw createError({
      statusCode: 404,
      statusMessage: "Resource not found",
    });
  }

  // Edits to a resource marked for deletion would vanish at publish
  if (resource.action === "delete") {
    throw createError({
      statusCode: 400,
      statusMessage:
        "Resource is marked for deletion. Restore the resource to edit it",
    });
  }

  const {
    title,
    description,
    identifier,
    identifierType,
    resourceSubType,
    resourceType,
    versionLabel,
  } = parsedBody.data;

  // A resource carried over from a published version keeps the identifier
  // and version label it was published with. Changing them means creating a
  // new version of the resource instead.
  if (
    resource.action !== "create" &&
    (identifier !== resource.identifier ||
      identifierType !== resource.identifierType ||
      (versionLabel || null) !== (resource.versionLabel || null))
  ) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "The identifier and version label of a published resource can't be changed. Create a new version instead.",
    });
  }

  if (resource.action === "clone") {
    resource.action = "update";
  }

  await prisma.$transaction(async (tx) => {
    // Only a new resource's identifier and version label can change
    if (resource.action === "create") {
      await lockDraftVersion(tx, version.id);
      await requireUniqueResource(tx, version.id, parsedBody.data, resource.id);
    }

    await tx.resource.update({
      data: {
        title,
        action: resource.action || "update",
        description,
        identifier,
        identifierType,
        resourceSubType: resourceSubType || null,
        resourceType,
        versionLabel,
      },
      where: {
        id: resourceid,
      },
    });

    await logActivity(tx, event, {
      action: "resource.update",
      collectionId,
      summary: title,
      targetId: resource.id,
      versionId: version.id,
    });
  });

  await touchCollection(collectionId);

  return {
    statusCode: 200,
    statusMessage: "Resource updated",
  };
});
