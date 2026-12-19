import { z } from "zod";
import { createId } from "@paralleldrive/cuid2";

export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinEditorPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const bodySchema = z
    .object({
      title: z.string().min(1).max(MAX_RESOURCE_TITLE_LENGTH),
      description: z.string().max(MAX_RESOURCE_DESCRIPTION_LENGTH),
      identifier: z.string().min(1),
      identifierType: z.string().min(1),
      resourceSubType: z.string().optional(),
      resourceType: z.string().refine(isValidResourceType),
      versionLabel: z.string().max(MAX_VERSION_LABEL_LENGTH).optional(),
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
    where: { collectionId, published: false },
  });

  // if there is no version return an error
  if (!version) {
    throw createError({
      statusCode: 404,
      statusMessage: "No draft version found",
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

  // A new resource starts its own canonical lineage: canonicalId = its own id
  const resourceId = createId();

  // Add the resource to the collection version
  await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);
    await requireUniqueResource(tx, version.id, parsedBody.data);

    await tx.resource.create({
      data: {
        id: resourceId,
        title,
        action: "create",
        canonicalId: resourceId,
        description,
        identifier,
        identifierType,
        resourceSubType: resourceSubType || null,
        resourceType,
        versionId: version.id,
        versionLabel: versionLabel || null,
      },
    });

    await logActivity(tx, event, {
      action: "resource.create",
      collectionId,
      summary: title,
      targetId: resourceId,
      versionId: version.id,
    });
  });

  await touchCollection(collectionId);

  return {
    resourceId,
    statusCode: 201,
  };
});
