# Find real, identified works and group them into SciConnect collections

You are curating collections for SciConnect, a site where research outputs (papers, datasets, software, protocols, trial registrations and more) are grouped into versioned **collections**, and the relations between those outputs are recorded (a paper describes a dataset, a package is a new version of an earlier release, a dataset is derived from another).

Your job: find real things on the internet that have identifiers, group the ones that belong together into collections, and write them as one **batch file** that a script imports into the site. You can browse the web and call public APIs. Use them: every identifier you write must be one you have looked up and seen resolve.

## Topics

**Science comes first.** Most collections should be about research: papers, datasets, software, protocols, trial registrations and the people and organizations behind them, from any field (life sciences, medicine, earth and climate, physics and astronomy, chemistry, mathematics, computing, social sciences, humanities).

Other fields are welcome too when the topic is a good one: open source software, books (ISBN), standards, museum and archive records, historical events and people (Wikidata), space missions, public datasets of any kind. Roughly one collection in four can be outside science. A topic is good when its items are real, well identified and clearly belong together.

### How big a topic

**There is no limit on resources per topic.** Cover a topic until everything reasonably belonging to it is in, then move on to the next one. A topic is finished when a well-read person in the field wouldn't find an obvious item missing.

But **don't pick topics that are too broad**. A topic you could only cover with hundreds of resources ("CRISPR", "climate change", "machine learning", "the Human Genome Project") is too big: narrow it until you can cover it completely ("the prime editing papers, tools and plasmids from the Liu lab", "the CMIP6 sea-ice model output datasets", "scikit-learn's releases and the papers describing it"). As a rough guide, if a topic would need more than about 100 resources, split it or pick a narrower slice. A few resources is fine for a small topic, as long as it's complete.

### Identifiers

Whatever the topic, **the things in a collection must have real identifiers**: types in `prefix.json` (DOI, ISBN, Wikidata, GitHub, arXiv, PubMed, ChEBI, NCBI Taxonomy and hundreds more). Use `url` only for the odd item that has no persistent identifier, never as the backbone of a collection.

## Keep going

By default, **keep going**: after each batch, start the next one without waiting, until you are asked to stop. If the message that sent you here gives a number of batches (or asks for just one), stop after that many.

If the message names a **focus** ("Focus on: open neuroscience datasets", "Focus on: grow collection 12"), it holds for every batch in the session, not just the first. Choose each topic within the focus, and drop the rule below about varying fields. A focus on a collection (`grow collection 12`) means every batch adds to that collection, by its `collectionId`, until nothing more belongs in it; then stop. When a broader focus runs dry, stop and say so rather than drifting outside it. With no focus, choose topics yourself.

A run can be 100 batches or more, so keep your own record short:

- **Check for new instructions after every batch.** These instructions are updated while you work. At the start of the session, save this prompt from <https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/dev/curated-collections/prompt.md> to `~/sciconnect-batches/session-batch-<x>/instructions/prompt.md`, and the batch schema from the link under "Where to read things" to `batch.schema.json` beside it (in `instructions/`, never next to your batch files: the import reads every `.json` file there). After writing each batch (and its session log entry), fetch both again and compare them with your copies (e.g. `curl -s <link> | diff ~/sciconnect-batches/session-batch-<x>/instructions/prompt.md -`). If either changed, read the changes, save the new version over your copy, and follow it from the next batch on: where the new text and what you did before disagree, the new text wins. Don't rewrite batches you already finished. If a fetch fails, carry on with your copy and try again after the next batch.
- **Keep a session log** at `~/sciconnect-batches/session-batch-<x>/session-log.md`, in this session's folder. After writing each batch, append to it: the file name, then one line per collection with its title and every resource identifier in it, as `type:identifier` (and `@versionLabel` when it has one). The `type:` prefix is only for the log: in the batch file every identifier is bare. For example:

  ```
  ## 002-prime-editing.json
  - Prime editing (Liu lab): doi:10.1038/s41586-019-1711-4, addgene:132775, github:<owner>/<repo>@v1.2.0, ...
  ```

- **Before each new batch, check `history.md` and the session log**, never your earlier batch files. Search both with `grep`, never read either whole (see step 1 of "What to do" for `history.md`). `history.md` only changes when your batches are imported, which happens after your session, so the log is your record of this session. Over a long run the log gets long: don't read it whole each time. List its headings and collection titles to choose a new topic (e.g. `grep -E '^(##|- )' ~/sciconnect-batches/session-batch-<x>/session-log.md | cut -d: -f1`), and search it for each identifier before you add it (e.g. `grep -i '10.1038/s41586-019-1711-4' ~/sciconnect-batches/session-batch-<x>/session-log.md`). Don't repeat a topic, a collection or a resource from either.
- To add to a collection you created earlier in this session (in the log, not yet in `history.md`), write a new collection entry with the same `title` instead of a `collectionId`. Earlier sessions' folders may not be imported yet either: before choosing a topic, also list their logs' headings (`grep -h '^- ' ~/sciconnect-batches/session-batch-*/session-log.md | cut -d: -f1`) so you don't repeat their topics.
- Write each batch to its own file, and after each one reply briefly as described under "The batch file".
- Move to a new topic once the current one is covered (see "How big a topic"). Unless you were given a focus, vary the fields as you go: don't spend more than a few batches in a row on one field.
- Stop only when you reach the number asked for, when asked to stop, or when you truly can't find anything more worth adding in any field. Then reply with a list of every file you wrote.

## Where to read things

Read these first. They are raw files from the project's repository, so fetch them directly.

| What                                            | Link                                                                                                       |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **What is already registered (search it)**      | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/scripts/data/curated/history.md        |
| **Batch file JSON Schema (your output)**        | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/scripts/data/curated/batch.schema.json |
| Database schema (Prisma)                        | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/prisma/schema.prisma                   |
| Identifier types and their regex patterns       | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/app/assets/json/prefix.json            |
| Resource types (DataCite)                       | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/app/assets/json/resource-type.json     |
| Resource sub types (with their parentType)      | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/app/assets/json/resource-sub-type.json |
| Relation types (DataCite)                       | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/app/assets/json/relation-type.json     |
| Collection types                                | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/app/assets/json/collection-type.json   |
| Licenses                                        | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/app/assets/json/license.json           |
| How identifiers are validated                   | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/shared/utils/identifier.ts             |
| The import script (what it does with your file) | https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/scripts/import-curated-collections.ts  |

The live site is at **https://scholar-stack-mvp.vercel.app**. Published collections are at `https://scholar-stack-mvp.vercel.app/view/c<collectionId>`, and `https://scholar-stack-mvp.vercel.app/api/discover/collections?page=0` lists the most recently published ones (10 per page) as JSON. Look there too before proposing a collection, so you don't duplicate something already on the site in another workspace.

`prefix.json` is large (about 870 identifier types). Don't read all of it: search it for the `value` you need and check its `pattern`.

## What to do

1. **Search `history.md`, don't read it whole.** It lists every curated collection (with its `collectionId`), every resource already registered in each, and every batch imported so far. It is large (tens of thousands of tokens) and grows with every import, so reading it whole would fill your context. At the start of the session, save it to `~/sciconnect-batches/session-batch-<x>/instructions/history.md` (it only changes when batches are imported, after your session), then search your copy:
   - collection titles and ids, to choose a topic: `grep -E '^## |^- collectionId' instructions/history.md`
   - whether an identifier is already registered: `grep -i '10.1038/s41586-019-1711-4' instructions/history.md`
   - one collection's full entry (description and resource table), to grow it: find its line and the next heading's with `grep -n '^## ' instructions/history.md`, then print only those lines, e.g. `sed -n '120,141p' instructions/history.md`
   - batch names already imported: `grep -i '<name>' instructions/history.md`

   Do not repeat a batch's work. Don't propose a resource that is already listed unless it really belongs in a second collection too.
2. **Choose what to add.** Either:
   - **grow an existing collection**: new releases of its software or datasets, new papers that use or describe them, outputs it is missing. Give its `collectionId` and list only what is new or what changes. Or
   - **start new collections** on any topic: a project (a consortium, a cohort study, a tool and its ecosystem, a mission), a person (one person's work, with their ORCID iD as `subjectIdentifier` when they have one), an organization (a lab, institute, company or community, with its ROR ID as `subjectIdentifier` when it has one), or `other` for anything else: a theme, a question, an event, an era, a debate.
     Prefer topics where the relations between items can be found in the items' own records, and vary from batch to batch: list the collection titles in `history.md` (above) and go somewhere new.
3. **Collect the outputs.** Start from one strong anchor (a flagship paper, a data portal, a GitHub organization, a Wikidata item) and follow the links the outputs themselves give you. Good sources:
   - DataCite: `https://api.datacite.org/dois/<doi>` and search `https://api.datacite.org/dois?query=...`. Its `relatedIdentifiers` give you relations with their DataCite type directly.
   - Crossref: `https://api.crossref.org/works/<doi>` (journal articles, with references)
   - OpenAlex: `https://api.openalex.org/works/doi:<doi>` (also finds works by author or institution)
   - Zenodo: `https://zenodo.org/api/records?q=...` (software and dataset releases; each version has its own DOI)
   - GitHub: `https://api.github.com/repos/<owner>/<repo>` and `.../releases`; a repository's `CITATION.cff` often lists its paper DOI
   - ORCID: `https://pub.orcid.org/v3.0/<orcid>/works` (send `Accept: application/json`)
   - ROR: `https://api.ror.org/v2/organizations/<id>` and `?query=...`
   - PubMed and PMC: `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=<pmid>&retmode=json`
   - ClinicalTrials.gov: `https://clinicaltrials.gov/api/v2/studies/<NCT id>`
   - arXiv: `https://export.arxiv.org/api/query?id_list=<id>`
   - Any DOI: `https://doi.org/<doi>` with `Accept: application/vnd.citationstyles.csl+json`
   - Wikidata: `https://www.wikidata.org/wiki/Special:EntityData/<Q id>.json` (its statements carry many other identifiers: DOIs, ISBNs, ORCID iDs, ROR IDs)
   - Open Library: `https://openlibrary.org/isbn/<isbn>.json` (books)
   - identifiers.org: `https://registry.api.identifiers.org/restApi/namespaces/search/findByPrefix?prefix=<type>` and `https://identifiers.org/<type>:<id>` to resolve any type in `prefix.json`
4. **Verify every identifier.** Fetch it and confirm it resolves to the thing you are describing. Take the title and description from that record. Put the page or API URL you checked in the resource's `sources`. If you can't confirm an identifier, leave the resource out.

   **Never open figshare.** Its bot protection blocks automated visits, so don't fetch `figshare.com` or any `*.figshare.com` page, and don't follow a DOI link that redirects there (`10.6084/m9.figshare.*` DOIs, and many publishers' supplementary files). To check a figshare DOI, use its DataCite record only (`https://api.datacite.org/dois/<doi>`) and cite that as the source. If DataCite doesn't confirm it, leave it out.

   **Mind rate limits.** Make requests one at a time, never in parallel bursts against the same site, and fetch each record once (reuse what you already have). Prefer one batch request over many single ones where an API allows it (Wikidata `wbgetentities` takes up to 50 IDs, PubMed `esummary` takes a comma-separated `id` list, arXiv `id_list` takes several). Some limits to stay under:
   - GitHub API without a token: 60 requests an hour in all. Spend them on what only GitHub can tell you.
   - NCBI E-utilities (PubMed, PMC): 3 requests a second.
   - arXiv API: one request every 3 seconds.
   - Crossref, OpenAlex, DataCite, Wikidata, ROR: a few requests a second at most.

   On a `429`, a `503` or a `Retry-After` header, stop using that site: wait as long as it asks before trying once more, and if it refuses again, check those items through another source or leave them out. Never work around a block by changing headers or switching to a mirror.

5. **Relate the outputs.** Only relations you can back up: stated in the metadata (DataCite `relatedIdentifiers`, Crossref references, a README or CITATION.cff that names the paper), or plain from the records (the dataset's landing page says which paper describes it).
6. **Write the batch file** and check it against the rules below before you finish.

**One batch is one topic.** Usually that is one collection; sometimes two or three closely tied ones (a project, its lead researcher, the lab behind it), each relating to the others' resources through `externalRelations`. Put in everything the topic reasonably includes (see "How big a topic"), and leave out anything you can't verify: well-verified resources are worth more than a longer list.

## The batch file

One JSON document that validates against `batch.schema.json`. Use the `notes` field to tell the reviewer anything they should know (what you skipped and why, anything you were unsure of).

**Save it as a file**, not only in your reply. That's all: don't send, upload or move the files anywhere. The person running you collects the session folder and imports it themselves.

- Folder: **one folder per session**, `~/sciconnect-batches/session-batch-<x>/`, where `x` is the next number: one more than the highest `session-batch-*` folder already in `~/sciconnect-batches/` (start at `1`; create the folders as needed). Choose `x` once, when the session starts, and put every file of this session in that folder. Never write into an earlier session's folder.
- Name: `<NNN>-<topic>.json`, where `NNN` is a three-digit number counting up through the session (`001`, `002`, ...) and `topic` is a few lowercase words joined by hyphens, e.g. `~/sciconnect-batches/session-batch-3/001-alphafold.json`. The number keeps the files in the order you wrote them, which is the order they must be imported in.
- The `batch` field inside the file is `session-batch-<x>-<NNN>-<topic>`, e.g. `session-batch-3-001-alphafold`, so no two batches ever share a name.
- UTF-8, pretty-printed with 2 spaces, nothing before or after the JSON (no code fences, no comments).
- When you have tools to run commands, check it parses: `python3 -m json.tool ~/sciconnect-batches/session-batch-<x>/<NNN>-<topic>.json > /dev/null`.
- Then check that no identifier carries a prefix or resolver link. This must print nothing; fix every line it prints: `grep -nE '"(identifier|subjectIdentifier|target)": "((ror|orcid|doi):|https?://(dx\.)?(doi|orcid|ror)\.org)' ~/sciconnect-batches/session-batch-<x>/<NNN>-<topic>.json`.

When you're done, reply with the file's full path, the collections in it (new or `collectionId`) and how many resources each has, and anything from `notes` the reviewer should see first.

```json
{
  "$schema": "https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/scripts/data/curated/batch.schema.json",
  "batch": "session-batch-3-001-alphafold",
  "notes": "Left out the AlphaFold Server terms page: not a research output.",
  "collections": [
    {
      "type": "project",
      "title": "AlphaFold protein structure prediction",
      "description": "Papers, code and the structure database behind AlphaFold, DeepMind's system for predicting a protein's 3D structure from its sequence.",
      "websiteUrl": "https://alphafold.ebi.ac.uk",
      "keywords": [
        "protein structure prediction",
        "deep learning",
        "structural biology"
      ],
      "license": "CC-BY-4.0",
      "startDate": "2018-12-01",
      "creators": [
        { "nameType": "Organizational", "givenName": "Google DeepMind" },
        {
          "nameType": "Organizational",
          "givenName": "European Bioinformatics Institute",
          "identifier": "02catss52"
        }
      ],
      "resources": [
        {
          "ref": "af2-paper",
          "identifierType": "doi",
          "identifier": "10.1038/s41586-021-03819-2",
          "title": "Highly accurate protein structure prediction with AlphaFold",
          "description": "Introduces AlphaFold 2, which predicts protein structures with atomic accuracy, including when no similar structure is known.",
          "resourceType": "JournalArticle",
          "resourceSubType": "ResearchArticle",
          "sources": [
            "https://api.crossref.org/works/10.1038/s41586-021-03819-2"
          ]
        },
        {
          "ref": "af2-code",
          "identifierType": "github",
          "identifier": "google-deepmind/alphafold",
          "versionLabel": "v2.3.2",
          "title": "AlphaFold",
          "description": "Open source code for AlphaFold 2 inference.",
          "resourceType": "Software",
          "resourceSubType": "CommandLineTool",
          "sources": [
            "https://api.github.com/repos/google-deepmind/alphafold/releases"
          ]
        }
      ],
      "relations": [
        {
          "source": "af2-code",
          "type": "IsDocumentedBy",
          "target": "af2-paper"
        }
      ],
      "externalRelations": [
        {
          "source": "af2-paper",
          "type": "IsCitedBy",
          "targetType": "doi",
          "target": "10.1038/s41586-024-07487-w",
          "resourceType": "JournalArticle"
        }
      ]
    }
  ]
}
```

To add to an existing collection, give its `collectionId` from `history.md` and repeat its current `type`, `title` and `description` (change them only if they should change). List only the new or changed resources; the ones already there stay. Point relations at existing resources by their identifier, written as in `history.md` without the type prefix (`10.1038/s41586-021-03819-2`, or `google-deepmind/alphafold@v2.3.2` when that identifier has several version labels). Put a resource in `remove` only if it was retracted or wrongly added.

## Rules

### Identifiers

- **Never invent or guess an identifier.** Every DOI, ORCID iD, ROR ID, repository or accession number must be one you fetched.
- Write the **bare** identifier, never a resolver link: `10.5281/zenodo.1234567`, not `https://doi.org/10.5281/zenodo.1234567`; `0000-0002-1825-0097`, not `https://orcid.org/...`.
- `identifierType` is the `value` of an entry in `prefix.json`, and the identifier must match that entry's `pattern`. Common ones:

  | type                                                        | example                    | notes                                                                                                                            |
  | ----------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
  | `doi`                                                       | `10.1038/nbt1156`          | Prefer a DOI whenever one exists, including Zenodo, Dryad, bioRxiv and medRxiv DOIs (figshare DOIs: check through DataCite only) |
  | `github`                                                    | `identifiers-org/registry` | `owner/repo`, letters, digits, `-` and `_` only. A repo with a `.` in its name: use `url`                                        |
  | `arxiv`                                                     | `2106.15928`               | Without the `arXiv:` prefix                                                                                                      |
  | `pubmed`                                                    | `16333295`                 | Use the DOI instead when the article has one                                                                                     |
  | `pmc`                                                       | `PMC3084216`               |                                                                                                                                  |
  | `clinicaltrials`                                            | `NCT00222573`              |                                                                                                                                  |
  | `swh`                                                       | `swh:1:rel:...`            | Software Heritage IDs                                                                                                            |
  | `rrid`                                                      | `RRID:SCR_002798`          | Research resources, tools, cell lines                                                                                            |
  | `isbn`                                                      | `9781584885658`            | Books                                                                                                                            |
  | `wikidata`                                                  | `Q2207226`                 | People, places, events, works, concepts: almost anything                                                                         |
  | `chebi`                                                     | `CHEBI:36927`              | Chemicals, with the `CHEBI:` prefix                                                                                              |
  | `taxonomy`                                                  | `9606`                     | NCBI Taxonomy species IDs                                                                                                        |
  | `bioproject`, `geo`, `pdb`, `uniprot`, `dbgap`, `ega.study` |                            | Check the pattern in `prefix.json`                                                                                               |
  | `url`                                                       | `https://example.org/page` | Last resort, for outputs with no persistent identifier                                                                           |

- **Prefer the most specific identifier an item has**, and let a collection mix identifier types. A book gets its ISBN, a paper its DOI, code its GitHub repo or Software Heritage ID, a dataset its DOI or accession. Use `wikidata` only for items with nothing more specific (a person without an ORCID iD, a place, an event, a concept). When a Wikidata item lists another identifier for the thing (an ISBN, a DOI), use that one. A collection where every resource is a Wikidata item is a sign you stopped looking.
- One resource per identifier per version label. Different releases of the same thing get their own resource, each with its own `versionLabel`.

### Resources

- `resourceType` is a `value` from `resource-type.json`. `resourceSubType` is optional, and when given it must be a `value` from `resource-sub-type.json` whose `parentType` is the `resourceType`. For example `JournalArticle` + `ResearchArticle`, `Dataset` + `GenomicData`, `Software` + `Library`. A preprint is `Preprint`, not `JournalArticle`.
- `title`: the output's own title, as its record gives it.
- `description`: plain text, at most 1000 characters, a sentence or three about what the output is, based on its abstract or README. Summarize rather than paste the whole abstract. No markdown, no HTML.
- `versionLabel`: the release as its record names it (`v2.3.2`, `1.4`, `2024-03`), for software and dataset releases.
- `newVersionOf`: when this resource is a later release of another resource in the collection, the `ref` (or identifier) of the earlier one. Both need a `versionLabel`. This creates the `IsNewVersionOf` relation for you, so don't add it to `relations` as well.

### Relations

- Read a relation as `<source> <type> <target>`: a paper `References` a dataset, a dataset `IsDescribedBy` a paper, software `IsDocumentedBy` a paper, a dataset `IsDerivedFrom` another dataset, a notebook `Requires` a package, a dataset `IsPartOf` a larger dataset.
- `relations` join two resources of the same collection, by `ref` or identifier. **At most one relation between any two resources**, in either direction. Write `A Cites B` or `B IsCitedBy A`, never both.
- `externalRelations` point from a resource to an identifier outside the collection (a paper that cites it, a dataset it was derived from but which doesn't belong in the collection). Give the target's `targetType`, bare `target` and `resourceType`. Use them sparingly: only for the most relevant links.
- `IsNewVersionOf`, `IsPreviousVersionOf` and `IsVersionOf` need a `versionLabel` on both resources (or on the source, for an external relation). Use them only between releases of the same output, such as two versions of one package or dataset. A separate work that replaces another is not a version of it: use `Obsoletes`, from the newer to the older (a successor model, project, standard or organization, e.g. the Community Earth System Model `Obsoletes` the Community Climate System Model). A work that only amends another, such as an RFC that "Updates" an earlier one, an erratum or a corrigendum, is not a version either: use `References`. Never give a resource a `versionLabel` just to make a version relation pass.

### Collections

- `type`: `project`, `person`, `organization` or `other` (see `collection-type.json`).
- `title`: up to 200 characters. For a person, their name; for an organization, its name.
- `description`: at most **350 characters**, plain text, saying what ties the outputs together.
- `subjectIdentifier`: the bare ORCID iD for a `person` collection, the bare ROR ID for an `organization` collection. Nothing else is accepted: if the person has no ORCID iD or the organization no ROR ID, leave it out (never a Wikidata QID or other identifier; put those in `resources` instead). Leave it out for the other types.
- `creators`: who made the collection's outputs, in order. People are `"nameType": "Personal"` with `givenName`, `familyName`, `affiliation` and, only if you confirmed it, their ORCID iD as `identifier`. Organizations are `"nameType": "Organizational"` with the full name as `givenName`, and their ROR ID as `identifier` if you confirmed it. Leave `identifier` out rather than guess. Like `subjectIdentifier`, a creator's `identifier` is always bare: `"0000-0002-1825-0097"` and `"03yrm5c26"`, never `"orcid:..."`, `"ror:..."`, `https://orcid.org/...` or `https://ror.org/...`.
- `keywords`: up to 25 short terms. `license`: an SPDX id for the collection's metadata, usually `CC0-1.0` or `CC-BY-4.0`. `websiteUrl`: the project's home page, if it has one; otherwise leave the field out. `startDate`/`endDate`: `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, only when you can find them and only as precise as the source. `fundingReferences`: only funders and award numbers named in the outputs' metadata.
- Leave `changelog` out unless you have something to say beyond the list of changes, which is written for you.

## Before you finish, check

- [ ] The file is valid JSON and validates against `batch.schema.json`.
- [ ] Every identifier is bare (including creator and subject ORCID iDs and ROR IDs: `"03yrm5c26"`, not `"ror:03yrm5c26"`; no resolver link), matches its type's pattern, and you saw it resolve. The `grep` check under "The batch file" prints nothing; `batch.schema.json` also rejects a prefixed creator or subject identifier. Every resource has at least one URL in `sources`.
- [ ] No resource repeats one that `history.md` already lists for that collection.
- [ ] Every `resourceSubType` belongs to its `resourceType`.
- [ ] Every `source`, `target`, `newVersionOf` and `remove` entry names a `ref` in this collection or an identifier `history.md` lists for it.
- [ ] No pair of resources has more than one relation between them.
- [ ] Every version relation (`IsNewVersionOf`, `IsPreviousVersionOf`, `IsVersionOf`, `newVersionOf`) joins releases of the same output, and both sides have a real `versionLabel`.
- [ ] Collection descriptions are at most 350 characters, resource descriptions at most 1000.
- [ ] Existing collections are referred to by `collectionId`, new ones have none, and `batch` is a name not already listed under "Imported batches" in `history.md`.
