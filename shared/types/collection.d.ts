interface CollectionGETAPIResponse {
  id: number;
  title: string;
  created: string;
  updated: string;
  description: string;
  hasPublishedVersion: boolean;
  /** The draft differs from the last published version (always true before the first publish) */
  hasUnpublishedChanges: boolean;
  imageUrl: string;
  private: boolean;
  workspaceId: string;
  type: string;
  /** ORCID (person) or ROR ID (organization) of who the collection is about */
  subjectIdentifier: string | null;
  subjectIdentifierType: string | null;
  keywords: string[];
  /** SPDX license identifier */
  license: string;
  websiteUrl: string;
  startDate: string | null;
  endDate: string | null;
  fundingReferences: FundingReference[];
  resources: ResourceType[];
  version: Version | null;
}

/** DataCite fundingReference */
interface FundingReference {
  funderName: string;
  funderIdentifier: string;
  funderIdentifierType: "ROR" | "Crossref Funder ID" | "Other" | "";
  awardNumber: string;
  awardTitle: string;
}

interface Collection {
  id: number;
  title: string;
  created: string;
  updated: string;
  description: string;
  imageUrl: string;
  version: Version | null;
}

type Collections = Array<Collection>;

interface CollectionAccessUser {
  id: string;
  name: string;
  created: string;
  emailAddress: string;
  role: string;
}

type CollectionAccessTeam = Array<CollectionAccessUser>;

interface CollectionCreator {
  affiliation: string;
  creatorIndex: number;
  creatorName: string;
  familyName: string;
  givenName: string;
  identifier: string;
  identifierType: string | undefined | null;
  nameType: string;
}

type CollectionCreators = Array<CollectionCreator>;
