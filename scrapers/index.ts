import { doiScraper } from "./doi";
import { githubScraper } from "./github";
import { gitlabScraper } from "./gitlab";
import type { IdentifierScraper } from "./types";

// Keyed by Resource.identifierType
const SCRAPERS = new Map<string, IdentifierScraper>([
  ["doi", doiScraper],
  ["github", githubScraper],
  ["gitlab", gitlabScraper],
]);

export const SCRAPED_IDENTIFIER_TYPES = [...SCRAPERS.keys()];

/** The scraper for an identifier type, or undefined when it has none yet */
export const findScraper = (identifierType: string) =>
  SCRAPERS.get(identifierType);
