import type { z } from "zod";
import { getJson } from "./getJson";
import { metricsOnly, noDetailsSchema } from "./metricsOnly";
import type { IdentifierScraper } from "./types";

type Response = {
  entities?: Record<
    string,
    { missing?: string; sitelinks?: Record<string, unknown> }
  >;
  error?: { code: string; info: string };
};

// Wikis that end in "wiki" like the Wikipedias do, but aren't one
const OTHER_WIKIS = new Set([
  "commonswiki",
  "foundationwiki",
  "incubatorwiki",
  "mediawikiwiki",
  "metawiki",
  "outreachwiki",
  "sourceswiki",
  "specieswiki",
  "wikidatawiki",
  "wikifunctionswiki",
  "wikimaniawiki",
]);

/** Counts the language editions of Wikipedia that have an article about it */
const wikipediaArticles = (
  toParams: (identifier: string) => Record<string, string>,
): IdentifierScraper<z.infer<typeof noDetailsSchema>> => ({
  detailsSchema: noDetailsSchema,
  scrape: async (identifier) => {
    const query = new URLSearchParams({
      action: "wbgetentities",
      format: "json",
      props: "sitelinks",
      ...toParams(identifier),
    });

    const { entities, error } =
      (await getJson<Response>(
        `https://www.wikidata.org/w/api.php?${query}`,
      )) ?? {};

    // Errors come with status 200
    if (error && error.code !== "no-such-entity") {
      throw new Error(`www.wikidata.org: ${error.info}`);
    }

    const entity = Object.values(entities ?? {})[0];

    if (!entity || entity.missing !== undefined) {
      return null;
    }

    const value = Object.keys(entity.sitelinks ?? {}).filter(
      (site) => site.endsWith("wiki") && !OTHER_WIKIS.has(site),
    ).length;

    return metricsOnly("wikidata", [
      { metric: "wikipediaArticles", source: "wikidata", value },
    ]);
  },
});

export const wikidataScraper = wikipediaArticles((ids) => ({ ids }));

/** Takes the title of an article in the English Wikipedia */
export const wikipediaScraper = wikipediaArticles((titles) => ({
  sites: "enwiki",
  titles,
}));
