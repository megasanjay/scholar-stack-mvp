# Adding several links

`/collections/:collectionid/resources/links` turns a pasted list into resources: paste, review, add.

```mermaid
flowchart TD
  Paste["Pasted text"] --> Parse["parseLinkLines<br/>links and identifiers, once each"]
  Parse --> Skip["Already in the draft: skipped"]
  Parse --> Look["POST /api/utils/link-preview<br/>one request per link, 5 at a time"]
  Look --> Kind{"Identifier type?"}
  Kind -- "doi, arxiv" --> Doi["doi.org, CSL JSON"]
  Kind -- "url" --> Page["The page's own title,<br/>og: and description tags"]
  Kind -- "other" --> None["Nothing: typed by hand"]
  Doi & Page & None --> Review["Review: fix titles and types, remove links"]
  Review --> Bulk["POST /api/collections/:id/resource-bulk<br/>up to 50, one transaction"]
```

- **All or none.** One resource that can't be added stops the whole list. Each one gets its own activity entry, through the same `createDraftResource` as adding a single resource.
- **A failed lookup isn't an error.** The person types a title instead. Some sites refuse automated requests, including large news sites such as The Guardian and The New York Times. We don't pretend to be a browser to get around that.
- **Images aren't looked up.** Showing them would mean either storing copies or having every visitor's browser contact the other site. That is still to be decided.
- **Not open to agents.** Their daily limit counts requests against the activity log, and they add resources one at a time.

## Fetching addresses people type in

The server visits addresses that anyone with an account can choose, so they must not lead to its own network. Always use [fetchPublic](../../server/utils/identifier/fetchPublic.ts) for this, never `fetch`:

- Only `http` and `https`, on their standard ports, without a user name.
- Private, local and reserved addresses are refused. The check is made on the address the connection then uses, so a name can't resolve to something else in between.
- Every redirect goes through the same checks.
- 8 seconds and 1 MB at most.

The page can be written to make a pattern slow, so those in [linkPreview](../../server/utils/identifier/linkPreview.ts) are bounded and stop at the next `<`.
