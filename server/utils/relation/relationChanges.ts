/**
 * What a draft's edited relations were before, for those carried over from the
 * last published version.
 * @returns the changed fields by relation id
 */
export default async function relationChanges(relations: AllRelationsItem[]) {
  const edited = relations.filter(
    ({ action, originalRelationId }) =>
      action === "update" && originalRelationId,
  );

  const originalIds = (external: boolean) =>
    edited.flatMap((relation) =>
      relation.external === external ? (relation.originalRelationId ?? []) : [],
    );

  const [internal, external] = await Promise.all([
    prisma.internalRelation.findMany({
      include: { source: true, target: true },
      where: { id: { in: originalIds(false) } },
    }),
    prisma.externalRelation.findMany({
      include: { source: true },
      where: { id: { in: originalIds(true) } },
    }),
  ]);

  const originals = new Map(
    [
      ...internal.map(formatInternalRelation),
      ...external.map(formatExternalRelation),
    ].map((original) => [original.id, original]),
  );

  const nameOf = (relation: AllRelationsItem) =>
    (relation.external ? relation.target : relation.targetName) ?? "";

  return new Map(
    edited.map((relation): [string, DraftFieldChange[]] => {
      const original = originals.get(relation.originalRelationId ?? "");

      if (!original) return [relation.id, []];

      const changes: DraftFieldChange[] = [];

      if (original.type !== relation.type) {
        changes.push({
          after: relation.type,
          before: original.type,
          field: "type",
        });
      }

      // Draft resources are copies, so compare what the target was copied from
      const sameTarget = relation.external
        ? original.target === relation.target &&
          original.targetType === relation.targetType
        : original.target === relation.targetOriginalId;

      if (!sameTarget) {
        changes.push({
          after: nameOf(relation),
          before: nameOf(original),
          field: "target",
        });
      }

      // An internal relation takes its resource type from the target
      if (
        relation.external &&
        original.resourceType !== relation.resourceType
      ) {
        changes.push({
          after: relation.resourceType ?? "",
          before: original.resourceType ?? "",
          field: "resourceType",
        });
      }

      return [relation.id, changes];
    }),
  );
}
