import { getJson } from "./getJson";
import { metricsOnly, noDetailsSchema } from "./metricsOnly";
import type { IdentifierScraper } from "./types";

/**
 * Types whose identifiers Europe PMC finds in the text of papers. Before adding
 * one, check that ACCESSION_ID:"..." has results for a well-known identifier.
 */
export const EUROPE_PMC_TYPES = [
  "arrayexpress",
  "biomodels.db",
  "bioproject",
  "cellosaurus",
  "chebi",
  "chembl",
  "chembl.compound",
  "clinicaltrials",
  "dbsnp",
  "emdb",
  "empiar",
  "ena.embl",
  "ensembl",
  "euclinicaltrials",
  "geo",
  "go",
  "insdc.gca",
  "interpro",
  "metabolights",
  "pdb",
  "pfam",
  "pride.project",
  "reactome",
  "refseq",
  "rrid",
  "uniprot",
];

/**
 * Counts the papers that mention a database record. It can't tell a record
 * nobody mentions from one that doesn't exist: both have none.
 */
export const europePmcScraper: IdentifierScraper = {
  detailsSchema: noDetailsSchema,
  scrape: async (identifier) => {
    const query = new URLSearchParams({
      format: "json",
      pageSize: "1",
      query: `ACCESSION_ID:"${identifier.replace(/"/g, "")}"`,
      resultType: "idlist",
    });

    const result = await getJson<{ hitCount: number }>(
      `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${query}`,
    );

    return result
      ? metricsOnly("europepmc", [
          {
            metric: "publications",
            source: "europepmc",
            value: result.hitCount,
          },
        ])
      : null;
  },
};
