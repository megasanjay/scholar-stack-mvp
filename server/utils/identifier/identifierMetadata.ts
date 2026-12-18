type Identified = { identifier: string; identifierType: string };

/**
 * One value per metric. Sources of the same metric overlap, so they are never
 * added up: the highest is the closest to complete.
 */
const highestPerMetric = (rows: { metric: string; value: number }[]) => {
  const values: Record<string, number> = {};

  for (const { metric, value } of rows) {
    values[metric] = Math.max(value, values[metric] ?? 0);
  }

  return values;
};

/** Journal or series, for the types that have one */
const containerOf = (details: unknown): string => {
  const container = (details as { container?: unknown } | null)?.container;

  return typeof container === "string" ? container : "";
};

/**
 * Add what is known about each resource's identifier, or null when nothing is
 * yet. Only reads: scrapers/ fills these tables, apart from the app.
 */
export const withIdentifierMetadata = async <T extends Identified>(
  resources: T[],
) => {
  const identifiersByType = new Map<string, Set<string>>();

  for (const { identifier, identifierType } of resources) {
    const identifiers = identifiersByType.get(identifierType) ?? new Set();

    identifiers.add(normalizeIdentifier(identifierType, identifier));
    identifiersByType.set(identifierType, identifiers);
  }

  const rows = identifiersByType.size
    ? await prisma.identifierMetadata.findMany({
        select: {
          details: true,
          identifier: true,
          identifierType: true,
          IdentifierMetric: { select: { metric: true, value: true } },
          licenseName: true,
          publishedDate: true,
          publisher: true,
        },
        where: {
          // Without a successful lookup a row only records the attempt
          fetchedAt: { not: null },
          OR: [...identifiersByType].map(([identifierType, identifiers]) => ({
            identifier: { in: [...identifiers] },
            identifierType,
          })),
        },
      })
    : [];

  const summaries = new Map(
    rows.map((row): [string, IdentifierSummary] => [
      `${row.identifierType}:${row.identifier}`,
      {
        container: containerOf(row.details),
        licenseName: row.licenseName,
        metrics: highestPerMetric(row.IdentifierMetric),
        publishedDate: row.publishedDate,
        publisher: row.publisher,
      },
    ]),
  );

  return resources.map((resource) => {
    const { identifier, identifierType } = resource;
    const key = `${identifierType}:${normalizeIdentifier(identifierType, identifier)}`;

    return { ...resource, metadata: summaries.get(key) ?? null };
  });
};
