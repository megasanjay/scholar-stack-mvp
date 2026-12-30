interface CollectionGETAPIResponse {
  id: number;
  /** The changelog is generated from the draft's changes when none is written */
  autoChangelog: boolean;
  title: string;
  created: string;
  updated: string;
  description: string;
  hasPublishedVersion: boolean;
  /** The draft differs from the last published version (always true before the first publish) */
  hasUnpublishedChanges: boolean;
  /** Versioned details the draft changed since the last published version */
  changedDetails: CollectionDetailField[];
  /** Relations the draft changed since the last published version, by action (create, update, delete) */
  changedRelations: Record<string, number>;
  imageUrl: string;
  /**
   * Every custom address, /view/<slug>, it has had, oldest first. At most one
   * is current
   */
  addresses: { slug: string; created: string; current: boolean }[];
  workspaceId: string;
  /** A personal workspace has no other members, so nobody else can have access */
  workspaceType: "personal" | "organization";
  type: string;
  /** ORCID (person) or ROR ID (organization) of who the collection is about */
  subjectIdentifier: string | null;
  subjectIdentifierType: string | null;
  keywords: string[];
  /** SPDX license identifier */
  license: string;
  websiteUrl: string;
  /** Project dates: "2025", "2025-03" or "2025-03-01" */
  startDate: string | null;
  endDate: string | null;
  fundingReferences: FundingReference[];
  /** Only used for a person */
  education: CareerEntry[];
  positions: CareerEntry[];
  resourceCount: number;
  resources: ResourceType[];
  version: Version | null;
}

/** A versioned collection detail that a draft can change */
type CollectionDetailField =
  | "title"
  | "description"
  | "type"
  | "subject"
  | "creators"
  | "keywords"
  | "license"
  | "websiteUrl"
  | "dates"
  | "fundingReferences"
  | "education"
  | "positions";

/** One item of a person's education or positions */
interface CareerEntry {
  text: string;
  /** "2025" or "2025-03" */
  startDate: string | null;
  /** Null while ongoing */
  endDate: string | null;
}

/** A CareerEntry in the settings form, where an empty date is "" */
type CareerFormEntry = Record<keyof CareerEntry, string>;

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
  imageUrl: string;
  role: string;
}

type CollectionAccessTeam = Array<CollectionAccessUser>;

interface CollectionCreator {
  affiliation: string;
  /** Bare ROR ID of the affiliation. Not stored when there is none */
  affiliationIdentifier?: string;
  creatorIndex: number;
  creatorName: string;
  familyName: string;
  givenName: string;
  identifier: string;
  identifierType: string | undefined | null;
  nameType: string;
}

type CollectionCreators = Array<CollectionCreator>;
