/**
 * Turn a custom address, current or former, into the collection's permanent
 * identifier (c2). Anything already written as c2 or v6 is returned as it is.
 * Throws a 404 if no collection has the address.
 */
export default async function resolveCollectionSlug(identifier: string) {
  if (/^[cv]\d+$/.test(identifier)) return identifier;

  const match = await prisma.collectionSlug.findUnique({
    select: { collectionId: true },
    where: { slug: normalizeCollectionSlug(identifier) },
  });

  if (!match) {
    throw createError({ message: "Collection not found", statusCode: 404 });
  }

  return `c${match.collectionId}`;
}
