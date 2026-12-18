# Scrapers

Looks up the identifiers that resources use and stores what their sources say: publisher, license, dates, and numbers such as citations or stars.

| Identifier type                                                                                               | Source                   | Numbers                                                                                            |
| ------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------- |
| `doi`                                                                                                         | DataCite, then Crossref  | Citations; views and downloads (DataCite, Zenodo); citations and grant acknowledgements (OpenAlex) |
| `arxiv`                                                                                                       | As its DOI               | As `doi`                                                                                           |
| `pubmed`, `pmc`                                                                                               | OpenAlex                 | Citations, grant acknowledgements                                                                  |
| `github`                                                                                                      | GitHub                   | Stars, forks; dependents (ecosyste.ms)                                                             |
| `gitlab`                                                                                                      | GitLab (gitlab.com only) | Stars, forks; dependents (ecosyste.ms)                                                             |
| `pypi`                                                                                                        | ecosyste.ms              | Dependents, downloads last month                                                                   |
| `orcid`, `ror`, `issn`                                                                                        | OpenAlex                 | Published works                                                                                    |
| `wikidata`, `wikipedia.en`                                                                                    | Wikidata                 | Wikipedia articles, one per language                                                               |
| Database records, such as `uniprot`, `pdb`, `geo` and `clinicaltrials` (list in [europePmc.ts](europePmc.ts)) | Europe PMC               | Publications that mention it                                                                       |

For DOIs and repositories, OpenAlex, Zenodo and ecosyste.ms only add numbers ([extraMetrics.ts](extraMetrics.ts)). When one of them can't be reached, the lookup still succeeds, earlier numbers stay, and it is tried again at the next lookup.

This is a background job, separate from the app, and can run on another machine. It fills two tables, `IdentifierMetadata` and `IdentifierMetric`, and the app only reads them.

## Running it

It needs this repository, `pnpm install`, and a `DATABASE_URL` in the environment or `.env`. The tables must already exist (`pnpm prisma:db:push`).

```bash
pnpm scrapers:run
```

It does one pass and exits, so run it on a schedule, such as cron every 15 minutes. Only identifiers that are due are looked up:

| Last lookup   | Looked up again after |
| ------------- | --------------------- |
| None yet      | Next run              |
| Succeeded     | 7 days                |
| Nothing found | 7 days                |
| Failed        | 1 hour                |
| Rate limited  | The limit resets      |

The exit code is 1 when any lookup failed. The reason is in `IdentifierMetadata.lastError`, and metadata from an earlier success is kept.

## Rate limits

Every request goes through [getJson.ts](getJson.ts), which spaces out requests to a host and reads the limits it reports. When a limit is reached, it waits up to a minute. If the reset is further away, the rest of that source's identifiers are put off until then, without sending more requests, and the other sources carry on. This doesn't count as a failure.

GitHub allows 60 requests an hour without a token and 5,000 with one. To raise the limit, set `GITHUB_TOKEN` to a [personal access token](https://github.com/settings/personal-access-tokens) with read-only access to public repositories.

Limits are tracked per run, so don't let two runs overlap.

## Adding an identifier type

1. Write a scraper next to [doi.ts](doi.ts) that implements `IdentifierScraper` from [types.ts](types.ts). Put what is specific to the type in `details`, and describe it with a Zod schema. Fetch with `getJson`, and add the source's limit to `SPACING_MS` in [getJson.ts](getJson.ts); without one, it gets a request a second.
2. Add it to the list in [index.ts](index.ts), under the type's name in `Resource.identifierType`.
3. If the identifier can be written in more than one way, add a case to `normalizeIdentifier` in [shared/utils/identifier.ts](../shared/utils/identifier.ts). The app uses it to find the row.
4. Take metric names from [shared/utils/identifierMetrics.ts](../shared/utils/identifierMetrics.ts), or add one there.

The tables don't change.
