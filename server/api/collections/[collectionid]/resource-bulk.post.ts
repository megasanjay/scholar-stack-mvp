import { z } from "zod";

const bodySchema = z
  .object({
    resources: z.array(resourceCreateBodySchema).min(1).max(MAX_BULK_RESOURCES),
  })
  .strict();

/**
 * Add several resources to the draft: all of them, or none if one can't be
 * added. Not open to agents, whose daily limit counts one change per request.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await collectionMinEditorPermission(event);

  const { collectionId } = await collectionContext(event);
  const { resources } = await parseBody(event, bodySchema);

  for (const resource of resources) {
    requireValidIdentifier(resource.identifierType, resource.identifier);
    requireUsableIdentifierType(resource.identifierType);
  }

  const version = await prisma.version.findFirst({
    select: { id: true },
    where: { collectionId, published: false },
  });

  if (!version) {
    throw createError({ message: "No draft version found", statusCode: 404 });
  }

  await prisma.$transaction(
    async (tx) => {
      await lockDraftVersion(tx, version.id);

      for (const resource of resources) {
        await createDraftResource(tx, event, {
          collectionId,
          resource,
          versionId: version.id,
        });
      }
    },
    // Several queries per resource, one after the other
    { timeout: 30_000 },
  );

  await touchCollection(collectionId);

  return { count: resources.length };
});
