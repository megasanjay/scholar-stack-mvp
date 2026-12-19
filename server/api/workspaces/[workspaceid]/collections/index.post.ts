import { z } from "zod";
import { nanoid } from "nanoid";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  // Any workspace member may create a collection
  await workspaceMinMemberPermission(event);

  const bodySchema = z
    .object({
      title: z.string().min(1).max(MAX_COLLECTION_TITLE_LENGTH),
      description: z.string().max(MAX_DESCRIPTION_LENGTH),
      type: z.string().refine(isValidCollectionType),
    })
    .strict();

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

  const { workspaceid } = event.context.params as { workspaceid: string };

  const { title, description, type } = parsedBody.data;

  // Create the collection and its first draft together
  const collection = await prisma.$transaction(async (tx) => {
    const created = await tx.collection.create({
      data: {
        CollectionAccess: {
          create: {
            role: "admin",
            userId,
          },
        },

        imageUrl: `https://api.dicebear.com/11.x/squircles/svg?seed=${nanoid()}&animation=true`,
        type,
        workspaceId: workspaceid,
      },
    });

    const { statusCode } = await collectionNewVersion(
      created.id,
      title,
      description,
      tx,
    );

    if (statusCode !== 201) {
      throw createError({
        statusCode: 500,
        statusMessage: "Failed to create collection version",
      });
    }

    await logActivity(tx, event, {
      action: "collection.create",
      collectionId: created.id,
    });

    await logActivity(tx, event, {
      action: "collection.createIn",
      summary: title,
      workspaceId: workspaceid,
    });

    return created;
  });

  return {
    collectionId: collection.id,
    statusCode: 201,
  };
});
