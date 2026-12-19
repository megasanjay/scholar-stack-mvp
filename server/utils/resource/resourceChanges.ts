import type { Resource } from "#shared/generated/client";

// The identifier and version label of a published resource can't change
const FIELDS = [
  "title",
  "description",
  "resourceType",
  "resourceSubType",
] as const;

/**
 * What a draft's edited resources were before, for those carried over from the
 * last published version.
 * @returns the changed fields by resource id
 */
export default async function resourceChanges(resources: Resource[]) {
  const edited = resources.filter(
    ({ action, originalResourceId }) =>
      action === "update" && originalResourceId,
  );

  const originals = edited.length
    ? await prisma.resource.findMany({
        select: {
          id: true,
          title: true,
          description: true,
          resourceSubType: true,
          resourceType: true,
        },
        where: {
          id: { in: edited.flatMap((r) => r.originalResourceId ?? []) },
        },
      })
    : [];

  const originalsById = new Map(originals.map((o) => [o.id, o]));

  return new Map(
    edited.map((resource): [string, DraftFieldChange[]] => {
      const original = originalsById.get(resource.originalResourceId ?? "");

      return [
        resource.id,
        original
          ? FIELDS.map((field) => ({
              after: resource[field] ?? "",
              before: original[field] ?? "",
              field,
            })).filter(({ after, before }) => after !== before)
          : [],
      ];
    }),
  );
}
