import type { Collection, Version } from "#shared/generated/client";

// What the settings form can change, by the name the activity log gives it
const DETAILS = {
  Title: ["collectionTitle"],
  Description: ["collectionDescription"],
  Type: ["type"],
  "Subject identifier": ["subjectIdentifier", "subjectIdentifierType"],
  Keywords: ["keywords"],
  License: ["license"],
  Website: ["websiteUrl"],
  Dates: ["startDate", "startDatePrecision", "endDate", "endDatePrecision"],
  Funding: ["fundingReferences"],
  Education: ["education"],
  "Professional positions": ["positions"],
  "Automatic changelog": ["autoChangelog"],
} as const;

type Details = Pick<
  Collection & Version,
  (typeof DETAILS)[keyof typeof DETAILS][number]
>;

/** Names of the collection details that differ between two saves */
export default function collectionDetailChanges(
  before: Details,
  after: Details,
) {
  return Object.entries(DETAILS)
    .filter(([, fields]) =>
      fields.some(
        (field) =>
          JSON.stringify(before[field]) !== JSON.stringify(after[field]),
      ),
    )
    .map(([name]) => name);
}
