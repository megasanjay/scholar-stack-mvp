# DOIs

Every published version gets a DOI, and so does its collection as a whole. Nothing is registered, or even queued, until DataCite's settings are in the environment. Until then the public page shows placeholder DOIs (`10.9898/...`) that don't resolve; the API and exports have none.

| DOI                      | Describes                                         | When it changes                                         |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------------- |
| `{prefix}/sciconnect.v6` | One published version                             | Once, when the next version is published, to link to it |
| `{prefix}/sciconnect.c2` | The collection, described like its latest version | On every publish                                        |

## Publishing

```mermaid
sequenceDiagram
  autonumber
  participant P as POST publish
  participant DB as Postgres
  participant S as syncCollectionDois
  participant D as DataCite
  participant T as doiSync plugin (every 5 minutes)

  P->>DB: in the publish transaction, queueDois:<br/>new v, c and previous v get pendingSince
  P--)S: after the commit, in the background
  loop new versions, then c, then the previous v
    S->>DB: lock the row
    S->>D: PUT /dois/{doi} (creates or updates)
    alt accepted
      S->>DB: registeredOn, clear pendingSince, log in DoiUpdate
    else failed
      S->>DB: lastError, next attempt in 5 min, 10 min, ... 24 h
      Note over S: Go on with the other versions. If a new v failed,<br/>skip c, so it never lists an unregistered version
    end
  end
  T->>S: whatever is still pending and due
```

- **Publishing never waits for DataCite.** If it is down, the version is still published and its DOI follows.
- **The public page, API and exports only show registered DOIs.** While one is being registered, the page and its citation use the URL.
- **A version that fails only holds back c.** Other versions are still sent. They can link to the failed one's DOI, which doesn't resolve until DataCite accepts it.
- **`PUT` replaces the metadata**, so sending a record twice is harmless.
- **Drafts get no DOIs.** They are only queued when a version is published.

## What the records say

Built by `buildDataciteJson` (v, also the public export) and `buildCollectionDataciteJson` (c) in [dataciteJson.ts](../../server/utils/publicApi/dataciteJson.ts).

| Field                         | v                                                                                | c                                               |
| ----------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------- |
| Title, creators, license, ... | That version's                                                                   | The latest version's                            |
| `version`                     | Its name                                                                         | Left out                                        |
| `publicationYear`             | Its own                                                                          | That of the first version                       |
| `dates`                       | `Issued`                                                                         | `Created` (first version), `Updated` (latest)   |
| Versions                      | `IsVersionOf` c, `IsNewVersionOf` the previous v, `IsPreviousVersionOf` the next | `HasVersion` for the first v and the latest 100 |
| Resources                     | `HasPart`, up to 300; `HasMetadata` links to the RO-Crate                        | Left out                                        |

- A version without a DOI, such as one published before DOIs were set up, is linked by its URL.
- **Both lists are capped**, because DataCite documents no limit and huge records are slow to register. Nothing is lost: every v links to c and its neighbors, so the history can be walked, and the RO-Crate has every resource. Over 300 resources, those with a DOI go first.
- The public DataCite exports are the same records, so they have the same caps.
- **`HasPart`, not `Collects`:** DataCite defines `Collects` for an instrument that collects data.
- Relations between resources don't fit in a DataCite record. They are in the RO-Crate and JSON exports.

## Setting it up

1. Apply the schema: `pnpm prisma:db:push`.
2. On a test deployment, set `DATACITE_PREFIX`, `DATACITE_REPOSITORY_ID` and `DATACITE_PASSWORD` to the DataCite **test** account's, and publish something. Test DOIs don't resolve at doi.org.
3. Look at the DOI in DataCite's test Fabrica, <https://doi.test.datacite.org>.
4. In production, set the production account's values and `DATACITE_API_URL=https://api.datacite.org`. Every publish from then on registers real DOIs, which **can never be deleted**.
5. Give older versions DOIs with `pnpm scripts:queue:dois --collection <number>`, or `--all`. Try `--dry-run` first: demo and curated collections count too.

Rows of another prefix are ignored, so moving from the test prefix to the real one needs no cleanup. To see what is stuck, look for `Doi` rows with a `lastError`.
