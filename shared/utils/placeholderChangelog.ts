/**
 * Drafts used to be seeded with a sample changelog built from these lines.
 * Some open drafts still carry one, so it is detected here: the publish and
 * changelog pages warn about it, and it doesn't count as a changelog.
 * Kept apart from mockData so the server can use it without loading faker.
 */

const CHANGELOG_ADDED = [
  "Added the second wave of participant data",
  "Added a data dictionary describing every variable",
  "Added a Jupyter notebook reproducing the main figures",
  "Added the trained model weights",
  "Added a preprint describing the study protocol",
  "Added links to the cleaned dataset on Zenodo",
];

const CHANGELOG_CHANGED = [
  "Updated the README with installation instructions",
  "Renamed several variables to follow the project naming conventions",
  "Updated the analysis code to the latest release",
  "Moved the raw imaging files to a separate resource",
  "Clarified the license for the derived data",
];

const CHANGELOG_FIXED = [
  "Fixed incorrect units for the temperature variables",
  "Fixed a broken link to the supplementary material",
  "Corrected the affiliation for one of the creators",
  "Removed duplicate participant records",
  "Fixed timestamps that were recorded in the wrong time zone",
];

const PLACEHOLDER_CHANGELOG_LINES = new Set([
  "Added",
  "Changed",
  "Fixed",
  ...CHANGELOG_ADDED,
  ...CHANGELOG_CHANGED,
  ...CHANGELOG_FIXED,
]);

/**
 * Whether a changelog is still the old sample text.
 * Heading and list markers are ignored, since the editor may rewrite them.
 */
export const isMockChangelog = (changelog: string) => {
  const lines = changelog
    .split("\n")
    .map((line) => line.replace(/^\s*(#+|[-*+])\s*/, "").trim())
    .filter(Boolean);

  return (
    lines.length > 0 &&
    lines.every((line) => PLACEHOLDER_CHANGELOG_LINES.has(line))
  );
};

/** Whether a draft has a real changelog, which publishing requires */
export const isChangelogWritten = (changelog?: string | null) =>
  !!changelog?.trim() && !isMockChangelog(changelog);
