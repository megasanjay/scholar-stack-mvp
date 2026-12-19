# Identifier metadata and metrics

Two tables hold what outside sources say about the identifiers that resources use. `IdentifierMetadata` has the descriptive part (publisher, license, dates) and `IdentifierMetric` the numbers (citations, downloads, stars, dependents). The [scrapers](../../scrapers/README.md) write them, and the app only reads them.

```mermaid
erDiagram
  Resource }o..o| IdentifierMetadata : "matched by value, no foreign key"
  IdentifierMetadata ||--o{ IdentifierMetric : "has (cascade delete)"

  Resource {
    string id PK
    string identifierType
    string identifier "as the user typed it"
  }
  IdentifierMetadata {
    string identifierType PK
    string identifier PK "normalized"
    string source "who described it, e.g. datacite or github"
    string publisher
    string publishedDate "2020, 2020-09 or 2020-09-16"
    string licenseName
    string licenseUrl
    json details "shaped by the scraper's detailsSchema"
    string status "ok | notFound | failed | rateLimited"
    string lastError
    datetime fetchedAt "last success, or null"
    datetime nextFetchAt "not looked up before this"
  }
  IdentifierMetric {
    string identifierType PK
    string identifier PK
    string metric PK "a name from IDENTIFIER_METRICS"
    string source PK "who counted, e.g. openalex or zenodo"
    float value "current, no history"
  }
```

## Why it is shaped this way

- **One row per identifier, not per resource.** Publishing clones every resource into a new draft. Keyed by identifier, the metadata is neither copied nor fetched again, and collections that share a DOI share its row.
- **No foreign key to `Resource`.** Many resources can have the same identifier, and a resource exists before its identifier is looked up. Rows stay when the last resource using them is deleted.
- **Normalized identifiers.** `normalizeIdentifier` gives each identifier one spelling: DOIs, GitHub and GitLab paths and PyPI names are lowercased. Always use it before looking up a row, or the match is missed.
- **Columns for what most types share, `details` for the rest.** A new identifier type needs a scraper, not a schema change.
- **Metrics are rows, keyed by source.** A new metric needs an entry in `IDENTIFIER_METRICS`, not a column, and two sources can count the same thing without overwriting each other.
- **Not part of a version.** A published version is frozen, but these numbers keep changing, so an old version shows today's counts.

## Writing: one lookup

`pnpm scrapers:run` takes every identifier that has a scraper and is due, one at a time.

```mermaid
flowchart TD
  Run["pnpm scrapers:run"] --> Due["Distinct normalized identifiers,<br/>minus rows with nextFetchAt in the future"]
  Due --> Scrape["scraper.scrape(identifier)<br/>through getJson"]
  Scrape --> How{"Result?"}
  How -- "found" --> Ok["ok<br/>metadata and metrics stored<br/>in one transaction<br/>due in 7 days"]
  How -- "404" --> NF["notFound<br/>due in 7 days"]
  How -- "error" --> Fail["failed<br/>due in 1 hour"]
  How -- "limit reached" --> RL["rateLimited<br/>due when the limit resets"]
  NF & Fail & RL --> Keep["Only status, lastError and nextFetchAt change:<br/>earlier metadata and metrics stay"]
```

`status` describes the last try, not whether there is data. To find rows with data, check that `fetchedAt` isn't null.

## Reading: the public page

```mermaid
flowchart LR
  Page["/view/:identifier"] --> API["GET /api/discover/collections/:identifier"]
  API --> With["withIdentifierMetadata(resources)"]
  With --> Q["One query for all identifiers,<br/>fetchedAt not null,<br/>metrics included"]
  Q --> Sum["resource.metadata<br/>IdentifierSummary or null"]
  Sum --> Line["Details of each resource<br/>publisher, journal, date,<br/>license, counts"]
  Sum --> Impact["Impact tab<br/>totals per metric"]
```

- **Never add up sources of one metric.** They overlap, so `withIdentifierMetadata` takes the highest.
- **Count an identifier once per collection.** The Impact tab removes duplicates before it adds up a metric.

## Reading: the draft

`checkIdentifiers` uses the same rows to flag a draft's added and edited resources: `notFound`, or `titleDiffers` when `details.title` (DOIs, arXiv, PubMed and PMC) doesn't match the resource's title ([titlesMatch](../../shared/utils/titlesMatch.ts)). Europe PMC only counts mentions, so its types stay `unchecked`. Rows stored before `details.title` was added have none until their next lookup.

## Applying the change

There are no migrations, so run `pnpm prisma:db:push`, then `pnpm prisma:generate`. Both tables are new and start empty; `pnpm scrapers:run` fills them.

| What                               | Where                                                                                                |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Tables                             | [prisma/schema.prisma](../../prisma/schema.prisma)                                                   |
| Scrapers, schedule and rate limits | [scrapers/README.md](../../scrapers/README.md)                                                       |
| Metric names                       | [shared/utils/identifierMetrics.ts](../../shared/utils/identifierMetrics.ts)                         |
| Normalizing                        | [shared/utils/identifier.ts](../../shared/utils/identifier.ts)                                       |
| Reading                            | [server/utils/identifier/identifierMetadata.ts](../../server/utils/identifier/identifierMetadata.ts) |
