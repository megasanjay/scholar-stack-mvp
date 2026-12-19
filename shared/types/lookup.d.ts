/** A creator's details from their public ORCID record */
interface OrcidProfile {
  /** Current (not ended) employments, with the bare ROR ID when ORCID has one */
  affiliations: { affiliation: string; identifier: string }[];
  familyName: string;
  givenName: string;
}

/** An organization's details from the ROR registry */
interface RorOrganization {
  city: string;
  country: string;
  name: string;
  /** The parent organization, e.g. the university a lab belongs to */
  parent: string;
  /** The parent's bare ROR ID */
  parentIdentifier: string;
  state: string;
}

/** What a public page shows about a resource's identifier */
interface IdentifierSummary {
  /** What it is part of, e.g. a journal; "" for most types */
  container: string;
  licenseName: string;
  /** By name, see IDENTIFIER_METRICS. Only those a source reported */
  metrics: Record<string, number>;
  /** As precise as is known: 2020, 2020-09 or 2020-09-16 */
  publishedDate: string;
  publisher: string;
}
