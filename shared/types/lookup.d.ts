/** A creator's details from their public ORCID record */
interface OrcidProfile {
  /** Current (not ended) employments, with the ROR ID when ORCID has one */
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
  state: string;
}
