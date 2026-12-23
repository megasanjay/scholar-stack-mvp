import type { H3Event } from "h3";

const MAX_INT = 2_147_483_647;

const notFound = () =>
  createError({
    message: "Collection not found",
    statusCode: 404,
    statusMessage: "Not found",
  });

/** c<collectionId> is the latest published version, v<versionId> a fixed one */
const parseIdentifier = (identifier: string) => {
  const match = /^([cv])([1-9]\d{0,9})$/.exec(identifier);
  const id = Number(match?.[2]);

  if (!match || id > MAX_INT) throw notFound();

  return { id, isCollection: match[1] === "c" };
};

const jsonArray = <T>(value: unknown) =>
  (Array.isArray(value) ? value : []) as Partial<T>[];

const apiLinks = (identifier: string) => {
  const self = `${SITE_URL}/api/v1/collections/${identifier}`;

  return {
    datacite: `${self}/datacite`,
    dataciteXml: `${self}/datacite.xml`,
    html: `${SITE_URL}/view/${identifier}`,
    roCrate: `${self}/ro-crate`,
    self,
  };
};

/**
 * A published version of a collection, in the shape the public API
 * returns and the metadata exports are built from. Fields are listed one by
 * one so that new columns don't become public by accident. Unlike the public
 * page's own endpoint, reading this doesn't count as a view.
 * @param identifier - c<collectionId> or v<versionId>
 * @param options.includePendingDois - Also give DOIs that aren't registered yet.
 * Only for the records that register them
 */
export const loadPublishedCollection = async (
  identifier: string,
  { includePendingDois = false } = {},
): Promise<PublishedCollection> => {
  const { id, isCollection } = parseIdentifier(identifier);

  const version = await prisma.version.findFirst({
    include: {
      collection: true,
      ExternalRelation: { orderBy: [{ created: "asc" }, { id: "asc" }] },
      InternalRelation: { orderBy: [{ created: "asc" }, { id: "asc" }] },
      Resource: { orderBy: [{ created: "asc" }, { id: "asc" }] },
    },
    orderBy: { created: "desc" },
    where: {
      ...(isCollection ? { collectionId: id } : { id }),
      published: true,
    },
  });

  if (!version) throw notFound();

  const versions = await prisma.version.findMany({
    orderBy: { created: "desc" },
    select: { id: true, name: true, publishedOn: true },
    where: { collectionId: version.collectionId, published: true },
  });

  const dois = await collectionDois(version.collectionId, {
    includePending: includePendingDois,
  });

  const { collection } = version;
  const details = publicVersionDetails(version);
  const { license, subjectIdentifier, subjectIdentifierType } = details;

  return {
    id: `v${version.id}`,
    collectionId: `c${collection.id}`,
    doi: dois.versions.get(version.id) ?? null,
    collectionDoi: dois.collection,
    type: version.type,
    title: version.collectionTitle || "Untitled collection",
    description: version.collectionDescription,
    version: version.name,
    publishedOn: version.publishedOn?.toISOString() ?? null,
    isLatestVersion: versions[0]?.id === version.id,
    changelog: version.changelog,
    subject:
      subjectIdentifier && subjectIdentifierType
        ? {
            identifier: subjectIdentifier,
            identifierType: subjectIdentifierType,
            url: identifierLink(subjectIdentifierType, subjectIdentifier),
          }
        : null,
    creators: jsonArray<CollectionCreator>(version.creators).map((creator) => ({
      name: creator.creatorName ?? "",
      nameType:
        creator.nameType?.toLowerCase() === "organizational"
          ? ("Organizational" as const)
          : ("Personal" as const),
      givenName: creator.givenName ?? "",
      familyName: creator.familyName ?? "",
      affiliation: creator.affiliation ?? "",
      affiliationIdentifier: creator.affiliationIdentifier ?? "",
      identifier: creator.identifier ?? "",
      identifierType: creator.identifierType?.toLowerCase() ?? "",
    })),
    keywords: version.keywords,
    license: license
      ? {
          id: license,
          url: `https://spdx.org/licenses/${encodeURIComponent(license)}.html`,
        }
      : null,
    websiteUrl: safeHttpUrl(version.websiteUrl) ?? null,
    startDate: details.startDate,
    endDate: details.endDate,
    fundingReferences: details.fundingReferences.map((funding) => ({
      funderName: funding.funderName ?? "",
      funderIdentifier: funding.funderIdentifier ?? "",
      funderIdentifierType: funding.funderIdentifierType ?? "",
      awardNumber: funding.awardNumber ?? "",
      awardTitle: funding.awardTitle ?? "",
    })),
    education: details.education,
    positions: details.positions,
    resources: version.Resource.map((resource) => ({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      identifier: resource.identifier,
      identifierType: resource.identifierType,
      resourceType: resource.resourceType,
      resourceSubType: resource.resourceSubType,
      url: identifierLink(resource.identifierType, resource.identifier) ?? null,
      versionLabel: resource.versionLabel,
    })),
    relations: {
      external: version.ExternalRelation.map((relation) => ({
        resourceType: relation.resourceType,
        sourceId: relation.sourceId,
        target: relation.target,
        targetType: relation.targetType,
        targetUrl: identifierLink(relation.targetType, relation.target) ?? null,
        type: relation.type,
      })),
      internal: version.InternalRelation.map((relation) => ({
        sourceId: relation.sourceId,
        targetId: relation.targetId,
        type: relation.type,
      })),
    },
    versions: versions.map(({ id: versionId, name, publishedOn }) => ({
      id: `v${versionId}`,
      doi: dois.versions.get(versionId) ?? null,
      publishedOn: publishedOn?.toISOString() ?? null,
      url: `${SITE_URL}/api/v1/collections/v${versionId}`,
      version: name,
    })),
    // Always of this exact version, also when asked for the latest one
    links: apiLinks(`v${version.id}`),
  };
};

/** The published version a public API route was asked for */
export const getPublishedCollection = (event: H3Event) =>
  loadPublishedCollection(getRouterParam(event, "identifier") ?? "");
