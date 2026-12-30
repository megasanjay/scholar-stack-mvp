# SciConnect

Show everything behind your work.

The parts of one piece of work usually end up in different places. For a study, that is the paper with a journal, the data in a repository and the code on GitHub. For a story, it is the article, the interviews and the documents behind it. Each can be found on its own, but how they fit together is easily lost. SciConnect records those connections.

People bring related resources (articles, books, recordings, datasets, software and more) together in **collections**, describe how they relate to each other, and publish fixed versions that others can find, cite and embed. It is built for research first, and open to anyone who wants to do the same for their own work, such as journalists, podcasters, writers, teachers and open source maintainers.

SciConnect doesn't host the resources: they stay where they are published, and collections point to them by link or identifier. More than 700 identifier types are supported besides plain web addresses, thanks to [identifiers.org](https://identifiers.org), whose registry provides the types and where their identifiers lead. Collections live in personal or organization **workspaces** and are managed by their members.

The app's name and web address are set in [shared/utils/siteUrl.ts](shared/utils/siteUrl.ts).

## Tech stack

- [Nuxt 4](https://nuxt.com) (Vue 3 + Nitro server API)
- [Nuxt UI](https://ui.nuxt.com) and [Tailwind CSS](https://tailwindcss.com) for the interface
- [PostgreSQL](https://www.postgresql.org), accessed through [Prisma](https://www.prisma.io) and [Kysely](https://kysely.dev)
- [nuxt-auth-utils](https://github.com/atinux/nuxt-auth-utils) for sessions, with argon2 password hashing
- [Pinia](https://pinia.vuejs.org) for client state

## Getting started

### Prerequisites

- Node.js 26
- pnpm 12
- Docker (for the local database)
- [mise](https://mise.jdx.dev) (optional): `mise install` sets up the Node and pnpm versions in `mise.toml`

### Setup

1. Clone the repository

   ```bash
   git clone https://github.com/megasanjay/scholar-stack-mvp.git
   cd scholar-stack-mvp
   ```

2. Install the dependencies

   ```bash
   pnpm install
   ```

3. Create your environment file from the example

   ```bash
   cp .env.example .env
   ```

4. Start the database (see [Database](#database)) and push the schema to it

   ```bash
   docker compose -f ./dev-docker-compose.yaml up -d
   pnpm prisma:db:push
   ```

5. Start the development server and open <http://localhost:3000>

   ```bash
   pnpm dev
   ```

### Environment variables

| Variable                                                         | Description                                                                                                                                                                                                 |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                   | PostgreSQL connection string. The default in `.env.example` matches the local Docker database.                                                                                                              |
| `NUXT_APP_SECRET`                                                | Secret used to seal session cookies. Required in production. Generate one with `openssl rand -base64 32`.                                                                                                   |
| `NUXT_TRUST_PROXY`                                               | How many reverse proxies that set `X-Forwarded-For` are in front of the app (`true` means one), so login and signup rate limiting sees the real client IP.                                                  |
| `NUXT_ORCID_CLIENT_ID`, `NUXT_ORCID_CLIENT_SECRET`               | Credentials for Sign in with ORCID, from [ORCID developer tools](https://orcid.org/developer-tools). Register `<site>/api/auth/orcid` as the redirect URI. The ORCID buttons are hidden until both are set. |
| `NUXT_ORCID_ENDPOINT`                                            | `https://orcid.org` (default), or `https://sandbox.orcid.org` with sandbox credentials for testing.                                                                                                         |
| `NUXT_ORCID_REDIRECT_URI`                                        | Optional. The full URL of `/api/auth/orcid`, when the app can't work out its own public URL (behind some proxies).                                                                                          |
| `BUNNY_STORAGE_ACCESS_KEY`, `BUNNY_STORAGE_BUCKET_NAME`          | Password and name of the Bunny storage zone that holds uploaded profile, workspace and collection images. Uploads are refused until these and `BUNNY_CDN_URL` are set.                                      |
| `BUNNY_CDN_URL`                                                  | Public URL of the pull zone in front of the storage zone.                                                                                                                                                   |
| `BUNNY_STORAGE_ENDPOINT`                                         | Storage API of the zone's region. Defaults to Los Angeles, `https://la.storage.bunnycdn.com`.                                                                                                               |
| `DATACITE_PREFIX`, `DATACITE_REPOSITORY_ID`, `DATACITE_PASSWORD` | DOI prefix and repository account from DataCite. No DOIs are registered until all three are set ([how](dev/mermaid/20-dois.md)).                                                                            |
| `DATACITE_API_URL`                                               | `https://api.test.datacite.org` (default), or `https://api.datacite.org` for real DOIs, which can never be deleted.                                                                                         |

## Development

### Database

The app uses PostgreSQL. `dev-docker-compose.yaml` runs a local instance on port 5432, with data kept in `./postgres-data`.

```bash
docker compose -f ./dev-docker-compose.yaml up      # foreground
docker compose -f ./dev-docker-compose.yaml up -d   # background
docker compose -f ./dev-docker-compose.yaml down    # stop
```

### Prisma

The schema is in [prisma/schema.prisma](prisma/schema.prisma), and the generated client is written to `shared/generated`. There are no migrations yet: schema changes are applied with `db push`.

| Command                | What it does                                        |
| ---------------------- | --------------------------------------------------- |
| `pnpm prisma:generate` | Regenerate the Prisma client (also runs on install) |
| `pnpm prisma:db:push`  | Apply the schema to the database                    |
| `pnpm prisma:studio`   | Open Prisma Studio to browse the data               |

### Scripts

| Command                                                              | What it does                                                                                                             |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `pnpm lint`                                                          | Run ESLint and Prettier checks                                                                                           |
| `pnpm lint:fix`                                                      | Format and fix lint issues                                                                                               |
| `pnpm build`                                                         | Generate the Prisma client and build for production                                                                      |
| `pnpm preview`                                                       | Preview the production build                                                                                             |
| `pnpm scripts:sync:identifiers [--dry-run]`                          | Sync `app/assets/json/prefix.json` with the identifiers.org registry                                                     |
| `pnpm scripts:queue:dois --all \| --collection <number> [--dry-run]` | Ask for DOIs for versions published before DOIs were set up ([how](dev/mermaid/20-dois.md))                              |
| `pnpm scrapers:run`                                                  | Look up metadata and metrics for identifiers that are due ([how](scrapers/README.md))                                    |
| `pnpm scripts:prune:activity [--dry-run]`                            | Delete collection activity older than a year. Runs weekly in GitHub Actions                                              |
| `pnpm scripts:remind:agent-expiry [--dry-run]`                       | Notify people 7, 3, 2 and 1 days before their agent's token expires, and once it has. Runs daily in GitHub Actions       |
| `pnpm scripts:assign:workspace:slug <workspaceId> <slug \| --clear>` | Set, change or clear an organization workspace's public slug                                                             |
| `pnpm scripts:seed:everything [--dry-run]`                           | Add The Everything Collection, a large made-up test project, to the ghost workspace                                      |
| `pnpm scripts:truncate:tables`                                       | Empty all tables in the database (destructive)                                                                           |
| `pnpm scripts:curated:import <batch.json>... [--dry-run] [--draft]`  | Import curated collections of real outputs into the ghost account's workspace ([how](dev/curated-collections/README.md)) |
| `pnpm reset`                                                         | Remove `node_modules` and build output, then reinstall                                                                   |

### Curated collections

The ghost account hosts a **Curated Collections** workspace of real research outputs that an agent finds on the web. [dev/curated-collections/README.md](dev/curated-collections/README.md) has the step-by-step workflow.

### Agents

People can give their own AI agents and scripts a token to edit drafts through the API. Agents read their instructions at `/agents.md`, people at `/docs#agents`. [dev/mermaid/17-agent-access.md](dev/mermaid/17-agent-access.md) covers the design and how to open another route to agents.

## Public API

Anyone can read published collections at `/api/v1`, without a token: as JSON, DataCite JSON or RO-Crate. It is described at `/api/v1/openapi.json` and `/docs/api`. The routes are in `server/api/v1` and the exports in `server/utils/publicApi`.

### Dependencies

Dependencies are pinned to exact versions (no `^` or `~`). `pnpm-workspace.yaml` sets a minimum release age of 5 days, so pnpm will not install a release newer than that.

### Project structure

```text
app/        Nuxt front end: pages, components, layouts, composables, stores
server/     Nitro API routes (server/api), middleware and server utilities
shared/     Code shared by app and server, including the generated Prisma client
prisma/     Prisma schema
scripts/    Maintenance scripts and the container start script
dev/        Developer documentation
```

### Architecture docs

[dev/mermaid](dev/mermaid/README.md) has Mermaid diagrams of how the app works: architecture, data model, auth, permissions, collection versioning and publishing, workspaces, move requests, notifications and more.

## Deployment

The [Dockerfile](Dockerfile) builds a production image that serves the app on port 3000. At startup, [scripts/start.sh](scripts/start.sh) waits for Postgres to accept queries, runs `prisma migrate deploy` if a `prisma/migrations` folder exists, then starts the server.

```bash
docker build -t sciconnect .
docker run -p 3000:3000 -e DATABASE_URL=... -e NUXT_APP_SECRET=... sciconnect
```
