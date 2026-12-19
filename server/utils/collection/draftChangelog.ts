import type { Version } from "#shared/generated/client";

/**
 * The changelog a draft would be published with right now. A written one is
 * kept. Without one, it's generated from the draft's changes when the
 * collection has autoChangelog on. Nothing is saved, so a generated changelog
 * follows the draft until someone edits it
 */
export default function draftChangelog(
  collection: { autoChangelog: boolean; type: string },
  draft: Version & { Resource: ChangelogSource["resources"] },
  changes: Pick<
    ChangelogSource,
    "changedDetails" | "changedRelations" | "hasPublishedVersion"
  >,
) {
  if (!collection.autoChangelog || isChangelogWritten(draft.changelog)) {
    return { changelog: draft.changelog, generated: false };
  }

  return {
    changelog: generateChangelog({
      ...changes,
      title: draft.collectionTitle,
      endDate: formatPartialDate(draft.endDate, draft.endDatePrecision),
      license: draft.license,
      resources: draft.Resource,
      startDate: formatPartialDate(draft.startDate, draft.startDatePrecision),
      type: collection.type,
      websiteUrl: draft.websiteUrl,
    }),
    generated: true,
  };
}
