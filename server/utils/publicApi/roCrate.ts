import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";

interface Entity {
  "@id": string;
  "@type": string | string[];
  [property: string]: unknown;
}

type Reference = { "@id": string };

const CONTEXT = "https://w3id.org/ro/crate/1.3/context";
const PROFILE = "https://w3id.org/ro/crate/1.3";

// DataCite's relation types as linked data. RO-Crate's own context lacks them
const DATACITE_TERMS = "http://purl.org/datacite/v4.4/";

const ref = (entity: { "@id": string }): Reference => ({
  "@id": entity["@id"],
});

/** schema.org types for resources that are works; the rest are CreativeWork */
const WORK_TYPES: Record<string, string | string[]> = {
  Audiovisual: "MediaObject",
  Book: "Book",
  BookChapter: "Chapter",
  Collection: "Collection",
  ConferencePaper: "ScholarlyArticle",
  DataPaper: "ScholarlyArticle",
  Dataset: "Dataset",
  Dissertation: "Thesis",
  Image: "ImageObject",
  Journal: "Periodical",
  JournalArticle: "ScholarlyArticle",
  PeerReview: "Review",
  Poster: "Poster",
  Preprint: "ScholarlyArticle",
  Presentation: "PresentationDigitalDocument",
  Report: "Report",
  // RO-Crate requires source code to be a File too
  Software: ["File", "SoftwareSourceCode"],
  Sound: "AudioObject",
};

/** Resources that aren't works, so can't be part of a dataset */
const OTHER_TYPES: Record<string, string> = {
  Award: "Grant",
  Event: "Event",
  Instrument: "Product",
  PhysicalObject: "Thing",
  Project: "Project",
  Service: "Service",
};

/**
 * Types RO-Crate treats as data, which must be part of the crate. Works that a
 * resource only relates to aren't, so they are described as CreativeWork
 */
const DATA_TYPES = new Set(["Dataset", "File", "MediaObject"]);

const schemaType = (
  identifierType: string,
  resourceType?: string | null,
): { isWork: boolean; type: string | string[] } => {
  if (identifierType === "orcid") return { isWork: false, type: "Person" };
  if (identifierType === "ror") return { isWork: false, type: "Organization" };

  const other = OTHER_TYPES[resourceType ?? ""];

  return other
    ? { isWork: false, type: other }
    : { isWork: true, type: WORK_TYPES[resourceType ?? ""] ?? "CreativeWork" };
};

const relatedType = (identifierType: string, resourceType?: string | null) => {
  const { type } = schemaType(identifierType, resourceType);

  return [type].flat().some((name) => DATA_TYPES.has(name))
    ? "CreativeWork"
    : type;
};

/** RO-Crate recommends a plain value over a list with one item */
const unwrapSingles = (entity: Entity) =>
  Object.fromEntries(
    Object.entries(entity).map(([property, value]) => [
      property,
      Array.isArray(value) && value.length === 1 ? value[0] : value,
    ]),
  );

/**
 * An RO-Crate 1.3 metadata document for a published version. The crate is
 * "detached": it describes resources that live elsewhere on the web, and its
 * root is the version's page. Unlike the DataCite record it keeps the relations
 * between resources.
 */
export const buildRoCrate = (collection: PublishedCollection) => {
  const entities = new Map<string, Entity>();
  const rootId = collection.links.html;

  /** Add an entity, unless something with its @id is already described */
  const describe = (entity: Entity): Reference => {
    if (!entities.has(entity["@id"])) entities.set(entity["@id"], entity);

    return ref(entity);
  };

  const publisher = describe({
    "@id": `${SITE_URL}/#identity`,
    "@type": "Organization",
    name: "SciConnect",
    url: SITE_URL,
  });

  const creators = collection.creators.map((creator, index) => {
    const isPerson = creator.nameType === "Personal";
    const url =
      creator.identifier && ["orcid", "ror"].includes(creator.identifierType)
        ? identifierLink(creator.identifierType, creator.identifier)
        : undefined;

    return describe({
      "@id": url ?? `#creator-${index + 1}`,
      "@type": isPerson ? "Person" : "Organization",
      name: creator.name,
      ...(isPerson && creator.givenName && { givenName: creator.givenName }),
      ...(isPerson && creator.familyName && { familyName: creator.familyName }),
      ...(isPerson &&
        creator.affiliation && {
          affiliation: describe({
            "@id": `#affiliation-${encodeURIComponent(creator.affiliation)}`,
            "@type": "Organization",
            name: creator.affiliation,
          }),
        }),
    });
  });

  const funding = collection.fundingReferences.map((reference, index) => {
    const id = reference.funderIdentifier;
    const funderUrl =
      safeHttpUrl(id) ??
      (id && reference.funderIdentifierType === "ROR"
        ? identifierLink("ror", id)
        : undefined);

    return describe({
      "@id": `#funding-${index + 1}`,
      "@type": "Grant",
      name:
        reference.awardTitle ||
        reference.awardNumber ||
        `Funding from ${reference.funderName}`,
      ...(reference.awardNumber && { identifier: reference.awardNumber }),
      funder: describe({
        "@id": funderUrl ?? `#funder-${index + 1}`,
        "@type": "Organization",
        name: reference.funderName,
      }),
    });
  });

  const license = collection.license
    ? describe({
        "@id": collection.license.url,
        "@type": "CreativeWork",
        name: collection.license.id,
        description: `SPDX license ${collection.license.id}`,
      })
    : // A license is required, but may be a description
      "No license was specified for this collection.";

  const hasPart: Reference[] = [];
  const mentions: Reference[] = [];
  const resourceEntities = new Map<string, Entity>();

  for (const resource of collection.resources) {
    const { isWork, type } = schemaType(
      resource.identifierType,
      resource.resourceType,
    );
    // Two resources can share an identifier, such as two versions of one
    // repository, and a person can also be a creator
    const id =
      resource.url && resource.url !== rootId && !entities.has(resource.url)
        ? resource.url
        : `#resource-${resource.id}`;

    const entity: Entity = {
      "@id": id,
      "@type": type,
      name: resource.title || "Untitled resource",
      ...(resource.description && { description: resource.description }),
      identifier: resource.identifier,
      ...(resource.url && { url: resource.url }),
      ...(isWork &&
        resource.versionLabel && { version: resource.versionLabel }),
      additionalType: resource.resourceSubType || resource.resourceType,
    };

    (isWork ? hasPart : mentions).push(describe(entity));
    resourceEntities.set(resource.id, entity);
  }

  const relate = (sourceId: string, type: string, target?: Reference) => {
    const source = resourceEntities.get(sourceId);

    if (!source || !target || !isValidRelationType(type)) return;

    source[type] = [...((source[type] as Reference[]) ?? []), target];
  };

  for (const { sourceId, targetId, type } of collection.relations.internal) {
    const target = resourceEntities.get(targetId);

    relate(sourceId, type, target && ref(target));
  }

  for (const relation of collection.relations.external) {
    const { target, targetType, targetUrl } = relation;

    if (!targetUrl && !isHijackedIdentifierType(targetType)) continue;

    relate(
      relation.sourceId,
      relation.type,
      describe({
        // Without a safe link, only its identifier says what it is
        "@id":
          targetUrl ??
          `#related-${encodeURIComponent(`${targetType}:${target}`)}`,
        "@type": relatedType(targetType, relation.resourceType),
        name: target,
        ...(!targetUrl && { identifier: `${targetType}:${target}` }),
        // Keeps what @type can't say about data outside the crate
        ...(relation.resourceType && { additionalType: relation.resourceType }),
        ...(targetUrl && { url: targetUrl }),
      }),
    );
  }

  return {
    "@context": [
      CONTEXT,
      Object.fromEntries(
        RELATION_TYPE_JSON.map(({ value }) => [
          value,
          `${DATACITE_TERMS}${value}`,
        ]),
      ),
    ],
    "@graph": [
      {
        "@id": "ro-crate-metadata.json",
        "@type": "CreativeWork",
        about: { "@id": rootId },
        conformsTo: { "@id": PROFILE },
      },
      {
        "@id": rootId,
        "@type": "Dataset",
        name: collection.title,
        description: collection.description || collection.title,
        datePublished: collection.publishedOn ?? undefined,
        version: collection.version,
        license,
        publisher,
        url: rootId,
        ...(collection.doi && {
          identifier: `https://doi.org/${collection.doi}`,
        }),
        ...(collection.keywords.length && { keywords: collection.keywords }),
        ...(creators.length && { creator: creators }),
        ...(funding.length && { funding }),
        ...(collection.websiteUrl && { sameAs: collection.websiteUrl }),
        ...(hasPart.length && { hasPart }),
        ...(mentions.length && { mentions }),
      },
      ...entities.values(),
    ].map(unwrapSingles),
  };
};
