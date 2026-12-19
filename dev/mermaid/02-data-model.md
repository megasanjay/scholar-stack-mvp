# Data model

From [prisma/schema.prisma](../../prisma/schema.prisma). A **Collection** is a stable container; its content lives in **Versions**. Resources and relations belong to a version, so each published version is a frozen snapshot and the one unpublished version is the draft.

```mermaid
erDiagram
  User ||--o{ WorkspaceMember : "belongs to"
  User ||--o{ CollectionAccess : "has"
  User ||--o{ Starred : "stars"
  User ||--o{ Notification : "receives"
  User ||--o{ Session : "signed in with"
  User ||--o{ CollectionMoveRequest : "requests"
  User |o--o{ CollectionMoveRequest : "responds to"

  Workspace ||--o{ WorkspaceMember : "has"
  Workspace ||--o{ Invite : "has pending"
  Workspace ||--o{ Collection : "holds (onDelete Restrict)"
  Workspace ||--o{ WorkspaceSlugRedirect : "old slugs"
  Workspace ||--o{ CollectionMoveRequest : "from"
  Workspace ||--o{ CollectionMoveRequest : "to"

  Collection ||--o{ Version : "has"
  Collection ||--o{ CollectionAccess : "grants"
  Collection ||--o{ Starred : "starred by"
  Collection ||--o{ CollectionMoveRequest : "moved by"

  Version ||--o{ Resource : "contains"
  Version ||--o{ InternalRelation : "contains"
  Version ||--o{ ExternalRelation : "contains"

  Resource ||--o{ InternalRelation : "source"
  Resource ||--o{ InternalRelation : "target"
  Resource ||--o{ ExternalRelation : "source"
  IdentifierMetadata ||--o{ IdentifierMetric : "has"
  Resource |o--o{ Resource : "originalResource (draft copy of)"

  User {
    string id PK
    string emailAddress UK
    string password "argon2 hash"
    string givenName
    string familyName
    bool emailVerified
  }
  Workspace {
    string id PK
    string title
    enum type "personal | organization"
    string slug UK "org page handle, admin-assigned"
  }
  WorkspaceMember {
    string userId PK
    string workspaceId PK
    enum role "owner | admin | member"
  }
  Invite {
    string emailAddress PK
    string workspaceId PK
  }
  WorkspaceSlugRedirect {
    string slug PK
    string workspaceId FK
  }
  Collection {
    int id PK
    string type "project | person | ... | other"
    string subjectIdentifierType "orcid | ror"
    string subjectIdentifier
    bool private
    bool autoChangelog "generate a missing changelog"
    int views
    string workspaceId FK
  }
  CollectionAccess {
    string userId PK
    int collectionId PK
    string role "admin | editor | viewer"
    bool hidden "hide from my dashboard"
  }
  CollectionMoveRequest {
    string id PK
    int collectionId FK
    string fromWorkspaceId FK
    string toWorkspaceId FK
    string requesterId FK
    enum status "pending | accepted | declined | cancelled"
    string respondedById FK
  }
  Version {
    int id PK
    int collectionId FK
    string name "Draft, then calver yyyy.ww.minor"
    string collectionTitle
    string collectionDescription
    json creators
    stringArray keywords
    string license "SPDX"
    json fundingReferences
    bool published
    datetime publishedOn
    string changelog
  }
  Resource {
    string id PK
    string canonicalId "same across collection versions"
    string lineageId "canonicalId of the resource this is a new version of"
    string identifierType "doi | url | ..."
    string identifier
    string resourceType
    string versionLabel
    string originalResourceId FK
    string action "create | update | delete | clone | null"
    int versionId FK
    int clicks
  }
  IdentifierMetadata {
    string identifierType PK "doi | github | uniprot | ..."
    string identifier PK "normalized"
    string source "datacite | github | ..."
    string publisher
    string publishedDate
    string licenseName
    json details "specific to the type"
    string status "ok | notFound | failed | rateLimited"
    datetime fetchedAt "last success"
    datetime nextFetchAt
  }
  IdentifierMetric {
    string identifierType PK
    string identifier PK "normalized"
    string metric PK "citations | stars | structures | ..."
    string source PK "github | pubmed | uniprot | ..."
    float value "current, no history"
  }
  InternalRelation {
    string id PK
    string sourceId FK
    string targetId FK
    string type "IsCitedBy, ..."
    bool mirror
    string action
    string originalRelationId FK
    int versionId FK
  }
  ExternalRelation {
    string id PK
    string sourceId FK
    string target "outside identifier"
    string targetType
    string type
    string action
    string originalRelationId FK
    int versionId FK
  }
  Starred {
    string userId PK
    int collectionId PK
  }
  Notification {
    string id PK
    string userId FK
    string title
    string body
    string type "info | success | warning"
    string url
    bool read
  }
```

## Rules the schema can't express

- **Identifier metadata is matched by value.** `IdentifierMetadata` (and its `IdentifierMetric` rows) has no foreign key to `Resource`: rows are looked up by type and normalized identifier, so every resource with the same DOI shares them. [scrapers/](../../scrapers/README.md) fills them, apart from the app, which only reads them. They are refreshed over time and not part of a frozen version.
- **Metric sources are never added up.** Several sources can count the same thing in `IdentifierMetric`, such as citations. Use one source, or the highest, per identifier, and count each identifier once per collection.
- **One draft per collection.** At most one `Version` with `published = false`. Enforced in `collectionNewVersion` and checked again in `validateCollectionDraftVersion`.
- **One pending move request per collection.** Enforced in `move-request/index.post.ts`.
- **Collections outlive workspaces.** `Collection.workspaceId` is `onDelete: Restrict`, because published versions may carry DOIs.
- **Collection roles only matter for plain members.** Workspace owners and admins get collection admin rights from their workspace role; `CollectionAccess` rows are for workspace `member`s (plus the creator's own admin row).
