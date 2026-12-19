import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";

export const dataciteCollectionType = (type: string) =>
  COLLECTION_TYPE_JSON.find(({ value }) => value === type)?.label ?? "Other";

/**
 * A DataCite 4.7 record in the JSON form its REST API uses. It has no `doi`: ours
 * aren't registered yet, so the record is identified by its URL instead.
 * Relations between resources have no place in a DataCite record.
 */
export const buildDataciteJson = (collection: PublishedCollection) => {
  const { endDate, startDate } = collection;
  const issued = collection.publishedOn?.slice(0, 10);

  return {
    alternateIdentifiers: [
      {
        alternateIdentifier: collection.links.html,
        alternateIdentifierType: "URL",
      },
    ],
    // DataCite requires at least one creator; :unav marks it as unavailable
    creators: collection.creators.length
      ? collection.creators.map(creatorJson)
      : [{ name: ":unav" }],
    dates: [
      ...(issued ? [{ date: issued, dateType: "Issued" }] : []),
      ...(startDate || endDate
        ? [
            {
              date: `${startDate ?? ""}/${endDate ?? ""}`,
              dateInformation: "Project period",
              dateType: "Coverage",
            },
          ]
        : []),
    ],
    descriptions: collection.description
      ? [{ description: collection.description, descriptionType: "Abstract" }]
      : [],
    fundingReferences: collection.fundingReferences.map((funding) => ({
      funderName: funding.funderName,
      ...(funding.funderIdentifier && {
        funderIdentifier: funding.funderIdentifier,
        funderIdentifierType: funding.funderIdentifierType || "Other",
      }),
      ...(funding.awardNumber && { awardNumber: funding.awardNumber }),
      ...(funding.awardTitle && { awardTitle: funding.awardTitle }),
    })),
    publicationYear: (issued ?? new Date().toISOString()).slice(0, 4),
    publisher: { name: "SciConnect" },
    relatedIdentifiers: [
      {
        relatedIdentifier: `${SITE_URL}/view/${collection.collectionId}`,
        relatedIdentifierType: "URL",
        relationType: "IsVersionOf",
        resourceTypeGeneral: "Collection",
      },
      ...(collection.websiteUrl
        ? [
            {
              relatedIdentifier: collection.websiteUrl,
              relatedIdentifierType: "URL",
              relationType: "IsDocumentedBy",
            },
          ]
        : []),
      ...collection.resources.flatMap(resourceJson),
    ],
    rightsList: collection.license
      ? [
          {
            rights: collection.license.id,
            rightsIdentifier: collection.license.id,
            rightsIdentifierScheme: "SPDX",
            rightsUri: collection.license.url,
            schemeUri: "https://spdx.org/licenses/",
          },
        ]
      : [],
    schemaVersion: "http://datacite.org/schema/kernel-4",
    subjects: [...new Set(collection.keywords)].map((subject) => ({ subject })),
    titles: [{ title: collection.title }],
    types: {
      resourceType: dataciteCollectionType(collection.type),
      resourceTypeGeneral: "Collection",
    },
    url: collection.links.html,
    version: collection.version,
  };
};

const creatorJson = (creator: PublishedCollection["creators"][number]) => {
  const scheme =
    DATACITE_NAME_IDENTIFIER_SCHEMES[creator.identifierType.toUpperCase()];
  const isPerson = creator.nameType === "Personal";

  return {
    name: creator.name,
    nameType: creator.nameType,
    ...(isPerson && creator.givenName && { givenName: creator.givenName }),
    ...(isPerson && creator.familyName && { familyName: creator.familyName }),
    affiliation: creator.affiliation
      ? [
          {
            name: creator.affiliation,
            ...(creator.affiliationIdentifier && {
              affiliationIdentifier: rorUrl(creator.affiliationIdentifier),
              affiliationIdentifierScheme: "ROR",
              schemeUri: "https://ror.org",
            }),
          },
        ]
      : [],
    nameIdentifiers:
      scheme && creator.identifier
        ? [
            {
              nameIdentifier: `${scheme.uri}${creator.identifier}`,
              nameIdentifierScheme: scheme.scheme,
              schemeUri: scheme.uri,
            },
          ]
        : [],
  };
};

const resourceJson = (resource: PublishedCollection["resources"][number]) => {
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
