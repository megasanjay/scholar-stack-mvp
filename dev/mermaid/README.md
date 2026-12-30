# How SciConnect works: diagrams

Mermaid diagrams of the app, drawn from the code as of commit `dc3ed8b`. Each file is Markdown with one or more `mermaid` blocks, so GitHub and VS Code (with a Mermaid preview extension) render them.

| File                                                         | What it shows                                                                       |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| [01-architecture.md](01-architecture.md)                     | Runtime pieces: Nuxt app, Nitro API, Prisma/Kysely, Postgres, outside lookups       |
| [02-data-model.md](02-data-model.md)                         | Entity-relationship diagram of the Prisma schema                                    |
| [03-auth.md](03-auth.md)                                     | Signup, login, sessions and route protection                                        |
| [04-permissions.md](04-permissions.md)                       | Workspace and collection roles, and how each permission check decides               |
| [05-collection-versions.md](05-collection-versions.md)       | Collection life cycle: draft, publish, new draft, discard                           |
| [06-draft-actions.md](06-draft-actions.md)                   | The `action` field on draft resources and relations                                 |
| [07-publish.md](07-publish.md)                               | Validation and the publish transaction                                              |
| [08-resource-new-version.md](08-resource-new-version.md)     | Adding a new version of a resource (canonicalId and lineageId)                      |
| [09-workspaces-and-members.md](09-workspaces-and-members.md) | Creating workspaces and collections, inviting members, roles                        |
| [10-move-requests.md](10-move-requests.md)                   | Moving a collection to another workspace                                            |
| [11-account-deletion.md](11-account-deletion.md)             | Deleting an account without losing collections                                      |
| [12-public-discovery.md](12-public-discovery.md)             | Public pages: view, org profiles, stars, clicks, search                             |
| [13-frontend-routes.md](13-frontend-routes.md)               | Page map, layouts and the auth middleware                                           |
| [14-notifications.md](14-notifications.md)                   | Which actions send notifications, and to whom                                       |
| [15-identifier-metadata.md](15-identifier-metadata.md)       | Metadata and metrics behind identifiers: tables, scraping, reading                  |
| [16-resource-ids.md](16-resource-ids.md)                     | Internal, canonical and lineage IDs: what each means and when to use it             |
| [17-agent-access.md](17-agent-access.md)                     | Agent tokens: what they can reach, how requests are checked and logged              |
| [18-activity-log.md](18-activity-log.md)                     | Who changed what in collections and workspaces: what is recorded and who can see it |
| [19-public-identifiers.md](19-public-identifiers.md)         | Policy for the public `c` and `v` identifiers: what must never change               |
| [20-dois.md](20-dois.md)                                     | Registering DOIs with DataCite, and what their records say                          |
| [21-adding-links.md](21-adding-links.md)                     | Adding several links at once, and how their titles are looked up safely             |
