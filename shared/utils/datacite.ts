/** Who issues a creator's identifier, as DataCite names them */
export const DATACITE_NAME_IDENTIFIER_SCHEMES: Record<
  string,
  { scheme: string; uri: string }
> = {
  ISNI: { scheme: "ISNI", uri: "https://isni.org/isni/" },
  ORCID: { scheme: "ORCID", uri: "https://orcid.org/" },
  ROR: { scheme: "ROR", uri: "https://ror.org/" },
};

// identifiers.org prefixes that DataCite 4.7 names as relatedIdentifierType.
// Anything else is exported as a URL
export const DATACITE_RELATED_IDENTIFIER_TYPES: Record<string, string> = {
  ark: "ARK",
  arxiv: "arXiv",
  cstr: "CSTR",
  doi: "DOI",
  igsn: "IGSN",
  isbn: "ISBN",
  issn: "ISSN",
  pubmed: "PMID",
  rrid: "RRID",
  swh: "SWHID",
  url: "URL",
};
