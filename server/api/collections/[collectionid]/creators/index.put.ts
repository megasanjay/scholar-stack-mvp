import { z } from "zod";
import type { Prisma } from "#shared/generated/client";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await collectionMinEditorPermission(event);

  const bodySchema = z
    .array(
      z
        .object({
          affiliation: z.string().max(MAX_CREATOR_FIELD_LENGTH),
          creatorIndex: z.number(),
          // "family, given"
          creatorName: z.string().max(MAX_CREATOR_FIELD_LENGTH * 2 + 2),
          familyName: z.string().max(MAX_CREATOR_FIELD_LENGTH),
          givenName: z.string().min(1).max(MAX_CREATOR_FIELD_LENGTH),
          identifier: z.string().max(MAX_CREATOR_FIELD_LENGTH),
          identifierType: z.string().max(MAX_CREATOR_FIELD_LENGTH),
          nameType: z.union([
            z.literal("Personal"),
            z.literal("Organizational"),
          ]),
        })
        .refine((data) => {
          if (data.identifierType && !data.identifier) {
            return false;
          }

          if (data.identifier && !data.identifierType) {
            return false;
          }

          return true;
        }),
    )
    .max(MAX_CREATORS);

  const body = await readBody(event);

  // Check if the body is present
  if (!body) {
    throw createError({
      message: "Missing required fields",
      statusCode: 400,
    });
  }

  // Check if the body is valid
  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      message: "The provided parameters are invalid",
      statusCode: 400,
    });
  }

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  const creators = parsedBody.data.map((creator, index) => {
    return {
      ...creator,
      creatorIndex: index,
      creatorName: creator.familyName
        ? `${creator.familyName}, ${creator.givenName}`
        : creator.givenName,
    };
  });

  const json = creators as Prisma.JsonArray;

  // Get the draft version of the collection
  const version = await prisma.version.findFirst({
    where: {
      collectionId,
      published: false,
    },
  });

  if (!version) {
    throw createError({
      message: "Version not found",
      statusCode: 404,
    });
  }

  // Update the version with the new creators
  await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, version.id);

    const updated = await tx.version.update({
      data: {
        creators: json,
      },
      where: { id: version.id },
    });

    // Compare what the database returns: it may reorder the keys
    if (JSON.stringify(updated.creators) !== JSON.stringify(version.creators)) {
      await logActivity(tx, event, {
        action: "creators.update",
        collectionId,
        versionId: version.id,
      });
    }
  });

  return {
    creators,
    statusCode: 200,
  };
});
