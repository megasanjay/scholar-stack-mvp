# Public pages and discovery

Anyone can read published versions. Drafts are only visible to people with access to the collection. Public identifiers are `c{collectionId}` (latest published version) and `v{versionId}` (a specific version). The rules they follow are in [19-public-identifiers.md](19-public-identifiers.md).

```mermaid
flowchart TD
  Visitor(("Visitor")) --> ViewIdx["/view<br/>GET /api/discover/collections<br/>(published, newest first)"]
  Visitor --> ViewOne["/view/:identifier"]
  Visitor --> Org["/org/:slug<br/>GET /api/orgs/:slug"]
  Visitor --> Home["/ (landing)<br/>GET /api/discover"]

  ViewOne --> Mid{"validateIds:<br/>c or v + positive int?"}
  Mid -- no --> N404["404"]
  Mid -- yes --> Kind{"c or v?"}
  Kind -- c --> Latest["latest published version<br/>of the collection"]
  Kind -- v --> Ver["that version, if published"]
  Latest & Ver --> Load["Load version + resources + relations<br/>+ all published versions + star count<br/>(only details its type shows)"]
  Load --> Page["Collection page:<br/>resources, relations graph (Vue Flow + dagre),<br/>version selector, metrics charts,<br/>DataCite XML / JSON download"]

  Page --> Click["Resource link clicked<br/>POST /api/discover/collections/:versionId/:resourceId<br/>→ Resource.clicks +1<br/>(per IP: 60 a minute,<br/>10 a day per resource)"]
  Page --> Star["Star / unstar (signed in)<br/>POST / DELETE .../star<br/>(404 if nothing is published)"]

  Org --> Slug{"Workspace with this slug<br/>and type organization?"}
  Slug -- yes --> OrgPage["Its published collections"]
  Slug -- no --> Redir{"In WorkspaceSlugRedirect?"}
  Redir -- yes --> Re["{ redirect: currentSlug }<br/>page navigates"]
  Redir -- no --> O404["404"]
```

A collection keeps the details its type doesn't use, such as funding saved before its type changed. `publicVersionDetails` in `server/utils/collection/publicDetails.ts` empties them, and every public endpoint that returns a version's details must use it. The catalog hides licenses the same way, in its query. `Version.provenance` is never returned.

## Custom addresses

An owner or publisher sets one in the collection's settings (`PUT /api/collections/:id/slug`), and it applies right away, without a new version. The collection must have been published first. [The limits](19-public-identifiers.md#limits-on-custom-addresses) stop people from hoarding names. `resolveCollectionSlug` turns it into `c{collectionId}` for `GET /api/discover/collections/:identifier`, so `/view/my-show` and `/embed/my-show` open the latest published version. The star and click routes and the public API only take the permanent identifiers.

## Embedding

`/embed/:identifier` is a plain list of a collection's resources for other websites to show in a frame. The code to paste is on the page's share tab, with a preview that frames the same page (`frame-src 'self'` allows it). It is the only page that can be framed by another site: `securityHeaders.ts` lifts `X-Frame-Options` and `frame-ancestors` for it. Keep it to public data and plain links. Anything that acts for a signed-in user could be clicked by someone who can't tell what they are clicking.

## Public API

Reads the same published versions, for scripts and agents. No session or token, 120 requests a minute per IP, and nothing is counted.

The JSON responses are defined once, as zod schemas in `server/utils/publicApi/publicApiSchemas.ts`. The routes take their types from them and `openapi.json` is built from them. `/docs/api` reads `openapi.json` to let people try each GET endpoint.

```mermaid
flowchart LR
  Client(("Script or agent")) --> List["GET /api/v1/collections"] --> Search["searchCatalog<br/>(shared with /view)"]
  Client --> One["GET /api/v1/collections/:identifier"] --> Load
  Client --> DC["GET .../datacite"] --> Load["getPublishedCollection:<br/>published,<br/>only fields its type shows"]
  Client --> DX["GET .../datacite.xml"] --> Load
  Client --> RO["GET .../ro-crate"] --> Load
  Client --> Spec["GET /api/v1/openapi.json"]
  Docs["/docs/api<br/>ApiExplorer"] --> Spec
  Load --> Json["JSON"] & Datacite["DataCite JSON<br/>(with its DOI once registered)"] & Crate["RO-Crate 1.3<br/>(keeps relations)"]
```

## Signed-in search (command palette)

```mermaid
flowchart LR
  K["AppSearch palette"] --> S["GET /api/search"]
  S --> W["User's workspaces"]
  S --> C["Collections they can view<br/>(workspace member), minus HiddenCollection"]
  W & C --> F["Filtered on the client"]
  K -- "while typing" --> SR["GET /api/search/resources?q="]
  SR --> R["First 12 matching resources in the<br/>latest version of those collections"]
```
