/**
 * Links to use instead of the identifiers.org registry's, keyed by its prefix,
 * for types that identifiers.org sends to the wrong page. {$id} is the
 * identifier without its type prefix, as in the registry's own urlPatterns.
 *
 * These skip identifiers.org, and are read when a link is built, so syncing
 * prefix.json does not undo them.
 *
 * registryUrlPatterns is what the registry had for the type's active resources
 * when the override was written. `pnpm scripts:sync:identifiers` warns on every
 * run while the registry has anything else. Then check the registry's new link:
 * remove the entry if it works, or else update registryUrlPatterns.
 *
 * Each one was opened on 2026-12-19 and shows the record.
 */
export const IDENTIFIER_LINK_OVERRIDES: Record<
  string,
  { homeUrl: string; registryUrlPatterns: string[]; urlPattern: string }
> = {
  // ecoliwiki.net was taken over. This is the real wiki, but it is very slow.
  ecoliwiki: {
    homeUrl: "https://ecoliwiki.org/colipedia/index.php/Welcome_to_EcoliWiki",
    registryUrlPatterns: [
      "http://ecoliwiki.net/colipedia/index.php/{$id}:Gene",
    ],
    urlPattern: "https://ecoliwiki.org/colipedia/index.php/{$id}:Gene",
  },
  mycobank: {
    homeUrl: "https://www.mycobank.org/",
    registryUrlPatterns: [
      "http://www.mycobank.org/Biolomics.aspx?Table=Mycobank&MycoBankNr_={$id}",
    ],
    urlPattern: "https://www.mycobank.org/mb/{$id}",
  },
  ncit: {
    homeUrl: "https://evsexplore.semantics.cancer.gov/evsexplore/",
    registryUrlPatterns: [
      "http://ncit.nci.nih.gov/ncitbrowser/ConceptReport.jsp?dictionary=NCI%20Thesaurus&code={$id}",
      "https://www.ebi.ac.uk/ols4/ontologies/ncit/terms?short_form=NCIT_{$id}",
    ],
    urlPattern:
      "https://evsexplore.semantics.cancer.gov/evsexplore/concept/ncit/{$id}",
  },
  ped: {
    homeUrl: "https://proteinensemble.org/",
    registryUrlPatterns: ["https://proteinensemble.org/{$id}"],
    urlPattern: "https://proteinensemble.org/entries/{$id}",
  },
  so: {
    homeUrl: "https://www.sequenceontology.org/",
    registryUrlPatterns: [
      "http://www.sequenceontology.org/miso/current_release/term/SO:{$id}",
      "http://purl.bioontology.org/ontology/SO/SO:{$id}",
      "https://www.ebi.ac.uk/ols4/ontologies/so/terms?obo_id=SO:{$id}",
    ],
    urlPattern:
      "https://www.sequenceontology.org/browser/current_release/term/SO:{$id}",
  },
};
