import { z } from "zod";

export default defineEventHandler(async (event) => {
  await protectRoute(event);
  await collectionMinEditorPermission(event);

  const bodySchema = z
    .object({
      // Empty clears it: drafts can go without one, but publishing needs it
      changelog: z.string().max(MAX_CHANGELOG_LENGTH),
    })
    .strict();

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

  const { changelog } = parsedBody.data;

  const latestVersion = await prisma.version.findFirst({
    orderBy: { created: "desc" },
    where: { collectionId },
  });

  if (!latestVersion) {
    throw createError({
      message: "No version found",
      statusCode: 404,
    });
  }

  if (latestVersion.published) {
    throw createError({
      message: "Cannot edit a published version",
      statusCode: 400,
    });
  }

  if (changelog !== latestVersion.changelog) {
    await prisma.$transaction(async (tx) => {
      await lockDraftVersion(tx, latestVersion.id);

      await tx.version.update({
        data: {
          changelog,
        },
        where: { id: latestVersion.id },
      });

      await logActivity(tx, event, {
        action: "changelog.update",
        collectionId,
        versionId: latestVersion.id,
      });
    });

    await touchCollection(collectionId);
  }

  return {
    message: "Version updated",
    statusCode: 200,
  };
});
