import COLLECTION_TYPE_JSON from "../../app/assets/json/collection-type.json";
import LICENSE_JSON from "../../app/assets/json/license.json";

/** What a changelog is written from: the draft's details and its changes */
export type ChangelogSource = Pick<
  CollectionGETAPIResponse,
  | "changedDetails"
  | "changedRelations"
  | "endDate"
  | "hasPublishedVersion"
  | "license"
  | "startDate"
  | "title"
  | "type"
  | "websiteUrl"
> & {
  resources: {
    action?: string | null;
    title: string;
    versionLabel?: string | null;
  }[];
};

const DETAIL_LABELS: Record<CollectionDetailField, string> = {
  title: "Title",
  description: "Description",
  type: "Type",
  subject: "Subject identifier",
  creators: "Creators",
  keywords: "Keywords",
  license: "License",
  websiteUrl: "Website",
  dates: "Project dates",
  fundingReferences: "Funding",
  education: "Education",
  positions: "Professional positions",
};

/** A collection detail's name, worded for the collection type as in settings */
export const collectionDetailLabel = (
  field: CollectionDetailField,
  collectionType?: string,
) => {
  if (field === "keywords") {
    if (collectionType === "person") return "Research interests";
    if (collectionType === "organization") return "Research areas";
  }

  if (field === "websiteUrl") {
    if (collectionType === "person") return "Homepage";
    if (collectionType === "project") return "Project website";
  }

  return DETAIL_LABELS[field];
};

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

const capitalize = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

/** "a", "a and b", "a, b and c" */
const joinList = (items: string[]) =>
  items.length > 1
    ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`
    : (items[0] ?? "");

/** One bullet for a changed detail, with the new value when it's short */
const detailLine = (
  field: CollectionDetailField,
  collection: ChangelogSource,
) => {
  const label = collectionDetailLabel(field, collection.type).toLowerCase();

  switch (field) {
    case "title":
      return `Renamed the collection to "${collection.title}"`;

    case "type": {
      const known = COLLECTION_TYPE_JSON.find(
        (option) => option.value === collection.type,
      );

      return `Changed the collection type to ${known?.label ?? collection.type}`;
    }

    case "license": {
      if (!collection.license) return "Removed the license";

      const known = LICENSE_JSON.find(
        (option) => option.value === collection.license,
      );

      return `Changed the license to ${known?.label ?? collection.license}`;
    }

    case "websiteUrl":
      return collection.websiteUrl
        ? `Changed the ${label} to <${collection.websiteUrl}>`
        : `Removed the ${label}`;

    case "dates": {
      const start = collection.startDate;
      const end = collection.endDate;

      if (!start && !end) return "Removed the project dates";

      return `Updated the project dates (${start || "no start date"} to ${end || "present"})`;
    }

    default:
      return `Updated the ${label}`;
  }
};

const resourceLine = (resource: ChangelogSource["resources"][number]) =>
  `- ${resource.title || "Untitled resource"}${
    resource.versionLabel ? ` (${resource.versionLabel})` : ""
  }`;

const RESOURCE_SECTIONS = [
  { action: "create", heading: "Added", verb: "adds" },
  { action: "update", heading: "Updated", verb: "updates" },
  { action: "delete", heading: "Removed", verb: "removes" },
] as const;

/**
 * A markdown changelog built from what the draft changed since the last
 * published version: collection details, resources and relations. The same
 * changes always give the same text
 */
export const generateChangelog = (collection: ChangelogSource) => {
  const isFirstRelease = !collection.hasPublishedVersion;

  const resourcesByAction = RESOURCE_SECTIONS.map((section) => ({
    ...section,
    resources: collection.resources
      .filter((resource) => resource.action === section.action)
      .sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      ),
  }));

  const relations = collection.changedRelations ?? {};

  const relationParts = [
    relations.create && `added ${plural(relations.create, "relation")}`,
    relations.update && `updated ${plural(relations.update, "relation")}`,
    relations.delete && `removed ${plural(relations.delete, "relation")}`,
  ].filter((part): part is string => !!part);

  // Summary sentence
  const summaryParts = [
    !isFirstRelease &&
      collection.changedDetails.length > 0 &&
      `updates the collection's ${joinList(
        collection.changedDetails.map((field) =>
          collectionDetailLabel(field, collection.type).toLowerCase(),
        ),
      )}`,
    ...resourcesByAction
      .filter(({ resources }) => resources.length)
      .map(
        ({ resources, verb }) =>
          `${verb} ${plural(resources.length, "resource")}`,
      ),
    relationParts.length > 0 &&
      `changes ${plural(
        (relations.create ?? 0) +
          (relations.update ?? 0) +
          (relations.delete ?? 0),
        "relation",
      )}`,
  ].filter((part): part is string => !!part);

  // When a part lists things itself, semicolons keep the parts apart
  const separator = summaryParts.some((part) => part.includes(","))
    ? "; "
    : ", ";

  const summaryList =
    summaryParts.length > 1
      ? `${summaryParts.slice(0, -1).join(separator)}${separator === "; " ? ";" : ""} and ${summaryParts.at(-1)}`
      : (summaryParts[0] ?? "");

  const summary = isFirstRelease
    ? `First release of this collection${
        summaryList ? `. It ${summaryList}` : ""
      }.`
    : summaryList
      ? `This version ${summaryList}.`
      : "No changes since the previous release.";

  const sections = [`## Summary\n\n${summary}`];

  if (!isFirstRelease && collection.changedDetails.length) {
    sections.push(
      `## Collection details\n\n${collection.changedDetails
        .map((field) => `- ${detailLine(field, collection)}`)
        .join("\n")}`,
    );
  }

  for (const { heading, resources } of resourcesByAction) {
    if (resources.length) {
      sections.push(
        `## ${heading}\n\n${resources.map(resourceLine).join("\n")}`,
      );
    }
  }

  if (relationParts.length) {
    const sentence = joinList(relationParts);

    sections.push(`## Relations\n\n- ${capitalize(sentence)}`);
  }

  return sections.join("\n\n");
};

/** Whether the draft has any change a generated changelog would describe */
export const hasDetectedChanges = (collection: ChangelogSource) =>
  collection.changedDetails.length > 0 ||
  collection.resources.some((resource) =>
    ["create", "update", "delete"].includes(resource.action ?? ""),
  ) ||
  Object.values(collection.changedRelations ?? {}).some((count) => count > 0);
