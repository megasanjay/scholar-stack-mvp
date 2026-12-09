import type { H3Event } from "h3";

interface CollectionContext {
  collectionId: number;
  workspaceId: string;
}

// Several permission checks run per request: look the collection up once
const cache = new WeakMap<H3Event, CollectionContext>();

/**
 * Resolve the collection in the route and the workspace it currently lives in.
 * Collection routes don't carry the workspace id, so a collection keeps the
 * same URLs when it moves to another workspace.
 *
 * Throws a 404 if the collection doesn't exist. Does not check permissions.
 */
export default async function collectionContext(
  event: H3Event,
): Promise<CollectionContext> {
  const cached = cache.get(event);

  if (cached) {
    return cached;
  }

  const { collectionid } = (event.context.params || {}) as {
    collectionid?: string;
  };

  // validateIds middleware has already rejected ids out of int range
  if (!collectionid || !/^\d+$/.test(collectionid)) {
    throw createError({
      statusCode: 404,
      statusMessage: "Collection not found",
    });
  }

  const collection = await prisma.collection.findUnique({
    select: { id: true, workspaceId: true },
    where: { id: parseInt(collectionid) },
  });

  if (!collection) {
    throw createError({
      statusCode: 404,
      statusMessage: "Collection not found",
    });
  }

  const context = {
    collectionId: collection.id,
    workspaceId: collection.workspaceId,
  };

  cache.set(event, context);

  return context;
}
