# Public pages and discovery

Anyone can read published versions of collections that aren't `private`. Public identifiers are `c{collectionId}` (latest published version) and `v{versionId}` (a specific version). The rules they follow are in [19-public-identifiers.md](19-public-identifiers.md).

```mermaid
flowchart TD
  Visitor(("Visitor")) --> ViewIdx["/view<br/>GET /api/discover/collections<br/>(published, not private, newest first)"]
  Visitor --> ViewOne["/view/:identifier"]
  Visitor --> Org["/org/:slug<br/>GET /api/orgs/:slug"]
  Visitor --> Home["/ (landing)<br/>GET /api/discover"]

  ViewOne --> Mid{"validateIds:<br/>c or v + positive int?"}
  Mid -- no --> N404["404"]
  Mid -- yes --> Kind{"c or v?"}
  Kind -- c --> Latest["latest published version<br/>of a non-private collection"]
  Kind -- v --> Ver["that version, if published<br/>and collection not private"]
  Latest & Ver --> Load["Load version + resources + relations<br/>+ all published versions + star count"]
  Load --> Count["views +1 on Collection and Version"]
  Count --> Page["Collection page:<br/>resources, relations graph (Vue Flow + dagre),<br/>version selector, metrics charts,<br/>DataCite XML / JSON download"]

  Page --> Click["Resource link clicked<br/>POST /api/discover/collections/:versionId/:resourceId<br/>→ Resource.clicks +1"]
  Page --> Star["Star / unstar (signed in)<br/>POST / DELETE .../star"]

  Org --> Slug{"Workspace with this slug<br/>and type organization?"}
  Slug -- yes --> OrgPage["Its public, published collections"]
  Slug -- no --> Redir{"In WorkspaceSlugRedirect?"}
  Redir -- yes --> Re["{ redirect: currentSlug }<br/>page navigates"]
  Redir -- no --> O404["404"]
```

## Public API

Reads the same published versions, for scripts and agents. No session or token, 120 requests a minute per IP, and reads don't count as views.

The JSON responses are defined once, as zod schemas in `server/utils/publicApi/publicApiSchemas.ts`. The routes take their types from them and `openapi.json` is built from them. `/docs/api` reads `openapi.json` to let people try each GET endpoint.

```mermaid
flowchart LR
  Client(("Script or agent")) --> List["GET /api/v1/collections"] --> Search["searchCatalog<br/>(shared with /view)"]
  Client --> One["GET /api/v1/collections/:identifier"] --> Load
  Client --> DC["GET .../datacite"] --> Load["getPublishedCollection:<br/>published, not private,<br/>only fields its type shows"]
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
  S --> C["Collections they can view<br/>(workspace member, or a CollectionAccess row)"]
  S --> R["Resources in each collection's latest version"]
  W & C & R --> F["Filtered on the client"]
```
