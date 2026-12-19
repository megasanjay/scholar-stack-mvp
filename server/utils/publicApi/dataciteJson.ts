import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";

export const dataciteCollectionType = (type: string) =>
  COLLECTION_TYPE_JSON.find(({ value }) => value === type)?.label ?? "Other";

/**
 * A DataCite 4.7 record of a version, in the JSON form its REST API uses. This is
 * also what its DOI is registered with. Without a DOI, the record is identified
 * by its URL alone. DataCite keeps the fields that an update leaves out, so empty
 * lists are included to clear them. Relations between resources have no place in
 * a DataCite record.
 */
export const buildDataciteJson = (collection: PublishedCollection) => {
  const { endDate, startDate } = collection;
  const issued = collection.publishedOn?.slice(0, 10);

  return {
    ...(collection.doi && { doi: collection.doi }),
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
    relatedIdentifiers: versionRelations(collection),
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

/**
 * The record of a collection's own DOI, which stands for all its versions:
 * described like the latest one, but listing the versions, not the resources.
 * @param latest - The collection's latest published version
 */
export const buildCollectionDataciteJson = (latest: PublishedCollection) => {
  const { version: _version, ...record } = buildDataciteJson(latest);
  const url = `${SITE_URL}/view/${latest.collectionId}`;
  const firstPublished = latest.versions.at(-1)?.publishedOn?.slice(0, 10);
  const lastPublished = latest.publishedOn?.slice(0, 10);

  return {
    ...record,
    doi: latest.collectionDoi,
    alternateIdentifiers: [
      { alternateIdentifier: url, alternateIdentifierType: "URL" },
    ],
    dates: [
      ...(firstPublished
        ? [{ date: firstPublished, dateType: "Created" }]
        : []),
      ...(lastPublished ? [{ date: lastPublished, dateType: "Updated" }] : []),
      ...record.dates.filter(({ dateType }) => dateType !== "Issued"),
    ],
    publicationYear: firstPublished?.slice(0, 4) ?? record.publicationYear,
    relatedIdentifiers: collectionRelations(latest),
    url,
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
