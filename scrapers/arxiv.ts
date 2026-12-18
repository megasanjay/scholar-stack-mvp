import { doiScraper } from "./doi";
import type { IdentifierScraper } from "./types";

/** Every arXiv paper has a DOI, which covers all of its versions */
export const arxivScraper: IdentifierScraper = {
  detailsSchema: doiScraper.detailsSchema,
  scrape: (identifier) =>
    doiScraper.scrape(
      `10.48550/arxiv.${identifier.toLowerCase().replace(/v\d+$/, "")}`,
    ),
};
