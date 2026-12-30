import { z } from "zod";

const HOUR_MS = 60 * 60 * 1000;

const bodySchema = z
  .object({
    // Null removes the address
    slug: z.string().transform(normalizeCollectionSlug).nullable(),
  })
  .strict();

const taken = () =>
  createError({ message: "That address is already taken", statusCode: 409 });

/**
 * Set, change or remove a collection's custom address. It isn't part of a
 * version, so it applies right away. Only a published collection can have one,
 * so empty collections can't hold names.
 */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  await collectionMinAdminPermission(event);

  rateLimit(event, {
    key: `collection-slug:${user.id}`,
    limit: 30,
    windowMs: HOUR_MS,
  });

  const { collectionId } = await collectionContext(event);
  const { slug } = await parseBody(event, bodySchema);

  const slugError = slug === null ? null : collectionSlugError(slug);

  if (slugError) {
    throw createError({ message: slugError, statusCode: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Locks the collection, so two changes can't interleave
      const [current] = await tx.$queryRaw<
        { slug: string | null }[]
      >`SELECT "slug" FROM "Collection" WHERE "id" = ${collectionId} FOR UPDATE`;

      if (!current || current.slug === slug) return;

      if (slug !== null) {
        const published = await tx.version.findFirst({
          select: { id: true },
          where: { collectionId, published: true },
        });

        if (!published) {
          throw createError({
            message: "Publish this collection before giving it an address",
            statusCode: 409,
          });
        }

        const known = await tx.collectionSlug.findMany({
          where: { OR: [{ collectionId }, { slug }] },
        });
        const existing = known.find((row) => row.slug === slug);

        if (existing && existing.collectionId !== collectionId) throw taken();

        if (!existing) {
          if (known.length >= MAX_COLLECTION_SLUGS) {
            throw createError({
              message: `A collection can have at most ${MAX_COLLECTION_SLUGS} addresses, including former ones. You can still go back to a former one`,
              statusCode: 409,
            });
          }

          await tx.collectionSlug.create({
            data: { collectionId, slug },
          });
        }
      }

      await tx.collection.update({
        data: { slug },
        where: { id: collectionId },
      });

      await logActivity(tx, event, {
        action: "collection.update",
        collectionId,
        summary: "custom address",
      });
    });
  } catch (error) {
    // Someone else took it at the same moment
    if (isUniqueConstraintError(error)) throw taken();

    throw error;
  }

  return { slug };
});
