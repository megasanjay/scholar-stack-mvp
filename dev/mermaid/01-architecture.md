# Architecture

SciConnect is one Nuxt app. Vue pages and Pinia stores run in the browser; the Nitro server under `server/` serves the JSON API under `/api`. Data lives in PostgreSQL, reached through Prisma (most routes) and Kysely (typed SQL, types generated from the Prisma schema by `prisma-kysely`).

```mermaid
flowchart LR
  subgraph Browser
    Pages["Vue pages<br/>app/pages"]
    Stores["Pinia stores<br/>workspace, collection, resource, link"]
    UI["Nuxt UI components<br/>+ Vue Flow relations graph<br/>+ ApexCharts"]
    Pages --> Stores
    Pages --> UI
  end

  subgraph Nitro["Nitro server (server/)"]
    MW["Server middleware<br/>log.ts (dev only)<br/>validateIds.ts"]
    API["API routes<br/>server/api/**"]
    Guards["Permission utils<br/>workspaceMin*Permission<br/>collectionMin*Permission"]
    Utils["Domain utils<br/>collectionNewVersion, moveCollectionToWorkspace,<br/>deleteUserAccount, rateLimit, password"]
    Session["nuxt-auth-utils<br/>sealed cookie session"]
    MW --> API
    API --> Guards
    API --> Utils
    API --> Session
  end

  subgraph Data
    Prisma["Prisma client<br/>shared/generated"]
    Kysely["Kysely<br/>shared/generated/kysely.ts"]
    PG[("PostgreSQL")]
    Prisma --> PG
    Kysely --> PG
  end

  subgraph External["Outside services"]
    ORCID["ORCID API"]
    ROR["ROR API"]
    Dicebear["DiceBear avatars"]
    Bunny["Bunny storage + CDN<br/>uploaded images"]
  end

  Pages -- "$fetch / useFetch /api/*" --> MW
  Guards --> Prisma
  Utils --> Prisma
  API --> Prisma
  API --> Kysely
  API -- "/api/utils/orcid/:orcid" --> ORCID
  API -- "/api/utils/ror/:ror" --> ROR
  UI -. "image URLs" .-> Dicebear
  API -- "PUT / DELETE .../image" --> Bunny
  UI -. "image URLs" .-> Bunny
```

## Uploaded images

Users, workspaces and collections each have an `imageUrl`, changed with `PUT` and `DELETE` on their `/image` route by the user, the workspace's owner or a collection admin. The server turns every upload into a 512px square WebP, which also drops metadata such as a photo's location, and stores it under a new random name. The image it replaces is then deleted from storage. Without an upload, a generated DiceBear image is shown.

## Request pipeline

Every API request goes through the same steps.

```mermaid
flowchart TD
  Req["HTTP request /api/..."] --> Log["middleware/log.ts<br/>logs method + path in dev"]
  Log --> Ids{"middleware/validateIds.ts<br/>collection / version id<br/>a positive 32-bit int?"}
  Ids -- no --> E404["404 Not found"]
  Ids -- yes --> Route["Route handler<br/>(file name sets method)"]
  Route --> Auth{"requireUserSession /<br/>protectRoute"}
  Auth -- "no session" --> E401["401"]
  Auth -- "public route<br/>(discover, orgs, auth)" --> Body
  Auth -- ok --> Perm{"Permission util"}
  Perm -- "not enough role" --> E403["403"]
  Perm -- "collection in a workspace<br/>you are not in" --> E404
  Perm -- ok --> Body["Validate body with zod"]
  Body -- invalid --> E400["400"]
  Body -- valid --> Work["Prisma / Kysely work<br/>(often in a $transaction)"]
  Work --> Resp["JSON response"]
```

## Scripts outside the request path

```mermaid
flowchart LR
  A["scripts/assign-workspace-slug.ts"] -->|"sets Workspace.slug,<br/>records old slug in WorkspaceSlugRedirect"| DB[(Postgres)]
  B["scripts/sync-identifiers.ts"] --> DB
  C["scripts/truncate-tables.ts"] -->|"wipes tables (dev)"| DB
  D["prisma migrate deploy"] --> DB
```
