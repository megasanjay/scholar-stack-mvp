/**
 * Reject collection and version IDs that aren't positive 32-bit integers
 * before they reach a route, so `parseInt` never hands NaN (or a number too
 * big for a Postgres int) to Prisma and causes a 500.
 */

const MAX_INT = 2_147_483_647;

const isValidId = (value: string) =>
  /^\d+$/.test(value) && Number(value) > 0 && Number(value) <= MAX_INT;

const notFound = () =>
  createError({ statusCode: 404, statusMessage: "Not found" });

export default defineEventHandler((event) => {
  const { pathname } = getRequestURL(event);

  // /api/collections/:collectionid/...
  const collectionMatch = pathname.match(/^\/api\/collections\/([^/]+)(\/|$)/);

  if (collectionMatch && !isValidId(collectionMatch[1] ?? "")) {
    throw notFound();
  }

  // /api/discover/collections/:identifier(/...)
  const discoverMatch = pathname.match(
    /^\/api\/discover\/collections\/([^/]+)(\/.*)?$/,
  );

  if (discoverMatch) {
    const identifier = discoverMatch[1] ?? "";
    const subPath = discoverMatch[2];

    // The public page takes c<collectionId>, v<versionId> or a custom address.
    // The routes below it take a plain number.
    const valid =
      !subPath || subPath === "/"
        ? (/^[cv]/.test(identifier) && isValidId(identifier.slice(1))) ||
          !collectionSlugError(normalizeCollectionSlug(identifier))
        : isValidId(identifier);

    if (!valid) {
      throw notFound();
    }
  }
});
