import type { Prisma } from "#shared/generated/client";

type Draft = Prisma.VersionGetPayload<{ include: { Resource: true } }>;

/**
 * What a collection's draft changes compared to its last published version
 * @param collectionId - The id of the collection
 * @param draft - The unpublished version, or null when there is none
 * @param tx - Pass the transaction client when called inside a transaction.
 */
export default async function collectionDraftChanges(
  collectionId: number,
  draft: Draft | null,
  tx?: Prisma.TransactionClient,
) {
  const client = tx ?? prisma;

  const publishedVersion = await client.version.findFirst({
    orderBy: { created: "desc" },
    select: {
      id: true,
      collectionDescription: true,
      collectionTitle: true,
      creators: true,
      education: true,
      endDate: true,
      endDatePrecision: true,
      fundingReferences: true,
      keywords: true,
      license: true,
      positions: true,
      startDate: true,
      startDatePrecision: true,
      subjectIdentifier: true,
      subjectIdentifierType: true,
      type: true,
      websiteUrl: true,
    },
    where: { collectionId, published: true },
  });

  // A draft has unpublished changes if it differs from the last published
  // version. Drafts start as clones (action "clone"), so any other action on a
  // resource or relation is an edit. A collection that was never published
  // has unpublished changes as soon as it has a draft.
  let hasUnpublishedChanges = false;

  // Which versioned details differ from the last published version. Empty
  // before the first publish, when everything is new
  let changedDetails: CollectionDetailField[] = [];

  // Relations added, updated or removed in the draft, by action
  const changedRelations: Record<string, number> = {};

  if (draft && !publishedVersion) {
    hasUnpublishedChanges = true;
  } else if (draft && publishedVersion) {
    const isEdited = (action: string | null) =>
      action !== null && action !== "clone";

    const editedFilter = {
      versionId: draft.id,
      action: { not: "clone" },
    };

    const [internalRelationEdits, externalRelationEdits] = await Promise.all([
      client.internalRelation.groupBy({
        _count: { _all: true },
        by: ["action"],
        where: editedFilter,
      }),
      client.externalRelation.groupBy({
        _count: { _all: true },
        by: ["action"],
        where: editedFilter,
      }),
    ]);

    for (const row of [...internalRelationEdits, ...externalRelationEdits]) {
      if (!row.action) continue;

      changedRelations[row.action] =
        (changedRelations[row.action] ?? 0) + row._count._all;
    }

    const sameJson = (a: unknown, b: unknown) =>
      JSON.stringify(a) === JSON.stringify(b);

    const detailChecks: Record<CollectionDetailField, boolean> = {
      title: draft.collectionTitle !== publishedVersion.collectionTitle,
      description:
        draft.collectionDescription !== publishedVersion.collectionDescription,
      type: draft.type !== publishedVersion.type,
      subject:
        draft.subjectIdentifier !== publishedVersion.subjectIdentifier ||
        draft.subjectIdentifierType !== publishedVersion.subjectIdentifierType,
      creators: !sameJson(draft.creators, publishedVersion.creators),
      keywords: !sameJson(draft.keywords, publishedVersion.keywords),
      license: draft.license !== publishedVersion.license,
      websiteUrl: draft.websiteUrl !== publishedVersion.websiteUrl,
      dates:
        draft.startDate?.getTime() !== publishedVersion.startDate?.getTime() ||
        draft.startDatePrecision !== publishedVersion.startDatePrecision ||
        draft.endDate?.getTime() !== publishedVersion.endDate?.getTime() ||
        draft.endDatePrecision !== publishedVersion.endDatePrecision,
      fundingReferences: !sameJson(
        draft.fundingReferences,
        publishedVersion.fundingReferences,
      ),
      education: !sameJson(draft.education, publishedVersion.education),
      positions: !sameJson(draft.positions, publishedVersion.positions),
    };

    changedDetails = (
      Object.keys(detailChecks) as CollectionDetailField[]
    ).filter((field) => detailChecks[field]);

    hasUnpublishedChanges =
      changedDetails.length > 0 ||
      draft.Resource.some((resource) => isEdited(resource.action)) ||
      internalRelationEdits.length > 0 ||
      externalRelationEdits.length > 0;
  }

  return {
    changedDetails,
    changedRelations,
    hasPublishedVersion: !!publishedVersion,
    hasUnpublishedChanges,
  };
}
