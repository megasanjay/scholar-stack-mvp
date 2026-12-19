interface RelatedIdentifier {
  relatedIdentifier: string;
  relatedIdentifierType: string;
  relationType: string;
  resourceTypeGeneral?: string;
}

// DataCite documents no limit, but huge records are slow to register and hard
// to use. Nothing is lost: each version links to its collection and neighbors,
// and HasMetadata leads to every resource
const MAX_RECENT_VERSIONS = 100;
const MAX_RESOURCES = 300;

/** A collection or version, by its DOI or else its URL */
const pageRelation = (
  relationType: string,
  identifier: string,
  doi: string | null,
): RelatedIdentifier => ({
  relatedIdentifier: doi ?? `${SITE_URL}/view/${identifier}`,
  relatedIdentifierType: doi ? "DOI" : "URL",
  relationType,
  resourceTypeGeneral: "Collection",
});

const websiteRelation = ({
  websiteUrl,
}: PublishedCollection): RelatedIdentifier[] =>
  websiteUrl
    ? [
        {
          relatedIdentifier: websiteUrl,
          relatedIdentifierType: "URL",
          relationType: "IsDocumentedBy",
        },
      ]
    : [];

const resourceRelation = (
  resource: PublishedCollection["resources"][number],
): RelatedIdentifier[] => {
  const type = DATACITE_RELATED_IDENTIFIER_TYPES[resource.identifierType];
  const relatedIdentifier = type ? resource.identifier : resource.url;

  if (!relatedIdentifier) return [];

  return [
    {
      relatedIdentifier,
      relatedIdentifierType: type ?? "URL",
      relationType: "HasPart",
      resourceTypeGeneral: isValidResourceType(resource.resourceType)
        ? resource.resourceType
        : "Other",
    },
  ];
};

/** The resources a record lists. Over the limit, those with a DOI go first */
const resourceRelations = ({ resources }: PublishedCollection) => {
  const all = resources.flatMap(resourceRelation);

  if (all.length <= MAX_RESOURCES) return all;

  const isDoi = (relation: RelatedIdentifier) =>
    relation.relatedIdentifierType === "DOI";

  return [
    ...all.filter(isDoi),
    ...all.filter((relation) => !isDoi(relation)),
  ].slice(0, MAX_RESOURCES);
};

/**
 * What a version's DataCite record links to: its collection, the versions next
 * to it, its full metadata, its website and its resources.
 */
export const versionRelations = (
  collection: PublishedCollection,
): RelatedIdentifier[] => {
  // Newest first
  const { versions } = collection;
  const index = versions.findIndex(({ id }) => id === collection.id);
  const previous = versions[index + 1];
  const next = versions[index - 1];

  return [
    pageRelation(
      "IsVersionOf",
      collection.collectionId,
      collection.collectionDoi,
    ),
    ...(previous
      ? [pageRelation("IsNewVersionOf", previous.id, previous.doi)]
      : []),
    ...(next ? [pageRelation("IsPreviousVersionOf", next.id, next.doi)] : []),
    // Has every resource, and the relations between them
    {
      relatedIdentifier: collection.links.roCrate,
      relatedIdentifierType: "URL",
      relationType: "HasMetadata",
    },
    ...websiteRelation(collection),
    ...resourceRelations(collection),
  ];
};

/**
 * What the record of a collection's own DOI links to: its first version, its
 * most recent ones, and its website.
 * @param latest - The collection's latest published version
 */
export const collectionRelations = (
  latest: PublishedCollection,
): RelatedIdentifier[] => {
  const oldestFirst = latest.versions.toReversed();
  const listed = oldestFirst.filter(
    (_, index) =>
      index === 0 || index >= oldestFirst.length - MAX_RECENT_VERSIONS,
  );

  return [
    ...listed.map(({ id, doi }) => pageRelation("HasVersion", id, doi)),
    ...websiteRelation(latest),
  ];
};
