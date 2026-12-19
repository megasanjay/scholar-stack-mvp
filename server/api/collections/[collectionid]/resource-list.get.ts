import { z } from "zod";

const querySchema = z.object({
  cursor: z.string().min(1).max(50).optional(),
  /** Only resources with this identifier, of any type */
  identifier: z.string().trim().min(1).max(2000).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

/**
 * The draft's resources without their descriptions, a page at a time. For
 * agents, which would otherwise read a large collection in full to find out
 * whether something is already in it.
 */
export default defineEventHandler(async (event) => {
  await requireUserOrAgent(event);
  await collectionMinViewerPermission(event);

  const query = querySchema.safeParse(getQuery(event));

  if (!query.success) {
    throw createError({
      message: `Invalid query. ${query.error.issues
        .map(({ message, path }) => `${path.join(".")}: ${message}`)
        .join("; ")}`,
      statusCode: 400,
    });
  }

  const { cursor, identifier, limit } = query.data;
  const { collectionId } = await collectionContext(event);

  const version = await prisma.version.findFirst({
    select: { id: true },
    where: { collectionId, published: false },
  });

  if (!version) {
    throw createError({
      message: "No draft version found",
      statusCode: 404,
    });
  }

  const resources = await prisma.resource.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true,
      title: true,
      action: true,
      identifier: true,
      identifierType: true,
      resourceType: true,
      updated: true,
      versionLabel: true,
    },
    where: { versionId: version.id },
  });

  // Compared here, as identifiers are stored the way they were typed
  const matches = identifier
    ? resources.filter(
        (resource) =>
          normalizeIdentifier(
            resource.identifierType,
            resource.identifier,
          ).toLowerCase() ===
          normalizeIdentifier(
            resource.identifierType,
            identifier,
          ).toLowerCase(),
      )
    : resources;

  // By value, so a resource removed between two pages doesn't end the list
  const rest = cursor ? matches.filter(({ id }) => id > cursor) : matches;
  const page = rest.slice(0, limit);

  return {
    nextCursor: rest.length > limit ? (page.at(-1)?.id ?? null) : null,
    resources: page,
    total: matches.length,
  };
});
