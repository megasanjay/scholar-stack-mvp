import { arxivScraper } from "./arxiv";
import { doiScraper } from "./doi";
import { EUROPE_PMC_TYPES, europePmcScraper } from "./europePmc";
import { githubScraper } from "./github";
import { gitlabScraper } from "./gitlab";
import { openAlexEntityScraper, openAlexWorkScraper } from "./openAlex";
import { pypiScraper } from "./pypi";
import type { IdentifierScraper } from "./types";
import { wikidataScraper, wikipediaScraper } from "./wikidata";

// Keyed by Resource.identifierType
const SCRAPERS = new Map<string, IdentifierScraper>([
  ["doi", doiScraper],
  ["github", githubScraper],
  ["gitlab", gitlabScraper],
  ["arxiv", arxivScraper],
  ["issn", openAlexEntityScraper("sources/issn")],
  ["orcid", openAlexEntityScraper("authors/orcid")],
  ["pmc", openAlexWorkScraper("pmcid")],
  ["pubmed", openAlexWorkScraper("pmid")],
  ["pypi", pypiScraper],
  ["ror", openAlexEntityScraper("institutions/ror")],
  ["wikidata", wikidataScraper],
  ["wikipedia.en", wikipediaScraper],
  ...EUROPE_PMC_TYPES.map((type): [string, IdentifierScraper] => [
    type,
    europePmcScraper,
  ]),
]);

export const SCRAPED_IDENTIFIER_TYPES = [...SCRAPERS.keys()];

/** The scraper for an identifier type, or undefined when it has none yet */
export const findScraper = (identifierType: string) =>
  SCRAPERS.get(identifierType);
