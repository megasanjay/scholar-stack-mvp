interface Checked {
  id: string;
  title: string;
  identifier: string;
  identifierType: string;
}

/** Counts mentions of a record, which doesn't show whether it exists */
const COUNTS_ONLY_SOURCE = "europepmc";

const keyOf = (identifierType: string, identifier: string) =>
  `${identifierType}:${normalizeIdentifier(identifierType, identifier)}`;

/**
 * Whether each resource's identifier was found at its source, and under the
 * same title. Only reads what the scrapers stored: an identifier they haven't
 * looked up yet, or can't, is "unchecked".
 * @returns the result by resource id
 */
export default async function checkIdentifiers(resources: Checked[]) {
  const rows = resources.length
    ? await prisma.identifierMetadata.findMany({
        select: {
          details: true,
          fetchedAt: true,
          identifier: true,
          identifierType: true,
          source: true,
          status: true,
        },
        where: {
          identifier: {
            in: resources.map((r) =>
              normalizeIdentifier(r.identifierType, r.identifier),
            ),
          },
          identifierType: { in: resources.map((r) => r.identifierType) },
        },
      })
    : [];

  const rowsByKey = new Map(
    rows.map((row) => [keyOf(row.identifierType, row.identifier), row]),
  );

  return new Map(
    resources.map((resource): [string, IdentifierCheck] => {
      const row = rowsByKey.get(
        keyOf(resource.identifierType, resource.identifier),
      );

      if (row?.status === "notFound") {
        return [resource.id, { status: "notFound" }];
      }

      // Later lookups can fail, but this one was found before
      if (!row?.fetchedAt || row.source === COUNTS_ONLY_SOURCE) {
        return [resource.id, { status: "unchecked" }];
      }

      const registeredTitle = (row.details as { title?: unknown } | null)
        ?.title;

      if (
        typeof registeredTitle === "string" &&
        !titlesMatch(resource.title, registeredTitle)
      ) {
        return [resource.id, { registeredTitle, status: "titleDiffers" }];
      }

      return [resource.id, { status: "found" }];
    }),
  );
}
