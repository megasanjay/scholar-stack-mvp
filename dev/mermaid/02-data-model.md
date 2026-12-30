# Data model

From [prisma/schema.prisma](../../prisma/schema.prisma). A **Collection** is a stable container; its content lives in **Versions**. Resources and relations belong to a version, so each published version is a frozen snapshot and the one unpublished version is the draft.

```mermaid
erDiagram
  User ||--o{ WorkspaceMember : "belongs to"
  User ||--o{ CollectionAccess : "has"
  User ||--o{ HiddenCollection : "hides"
  User ||--o{ Starred : "stars"
  User ||--o{ Notification : "receives"
  User ||--o{ Session : "signed in with"
  User ||--o{ CollectionMoveRequest : "requests"
  User |o--o{ CollectionMoveRequest : "responds to"

  User ||--o{ AgentToken : "agents act as"

  Workspace ||--o{ AgentToken : "limits"
  Workspace ||--o{ WorkspaceMember : "has"
  Workspace ||--o{ Invite : "has pending"
  Workspace ||--o{ Collection : "holds (onDelete Restrict)"
  Workspace ||--o{ WorkspaceSlugRedirect : "old slugs"
  Workspace ||--o{ CollectionMoveRequest : "from"
  Workspace ||--o{ CollectionMoveRequest : "to"

  Collection ||--o{ Version : "has"
  Collection ||--o{ CollectionSlug : "custom addresses, old and new"
  Collection ||--o{ CollectionAccess : "grants"
  Collection ||--o{ HiddenCollection : "hidden by"
  Collection ||--o{ Starred : "starred by"
  Collection ||--o{ CollectionMoveRequest : "moved by"
  Collection ||--o{ AgentTokenCollection : "open to"
  Collection |o--o{ Activity : "history"
  Workspace |o--o{ Activity : "history"

  AgentToken ||--o{ AgentTokenCollection : "covers"
  AgentToken |o--o{ Activity : "made"
  User |o--o{ Activity : "made"
  User |o--o{ Activity : "is about"
  Version |o--o{ Activity : "changed"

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
    bool autoChangelog "generate a missing changelog"
    string slug "custom address shown to people, or null"
    string workspaceId FK
  }
  CollectionSlug {
    string slug PK
    int collectionId FK
  }
  CollectionAccess {
    string userId PK
    int collectionId PK
    string role "admin (publisher) | editor"
  }
  HiddenCollection {
    string userId PK
    int collectionId PK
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
    string name "Draft, then year.week.counter"
    string collectionTitle
    string collectionDescription
    string type "project | person | ... | other"
    string subjectIdentifierType "orcid | ror"
    string subjectIdentifier
    json creators
    stringArray keywords
    string license "SPDX"
    json fundingReferences
    json education "for a person"
    json positions "for a person"
    bool published
    datetime publishedOn
    json provenance "set when published"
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
  AgentToken {
    string id PK
    string name
    string tokenHash UK "SHA-256"
    string hint "last 4 characters"
    string userId FK
    string workspaceId FK
    bool allCollections
    datetime expires
    datetime expiryReminded "when its owner was last told"
    datetime lastUsed
  }
  AgentTokenCollection {
    string tokenId PK
    int collectionId PK
  }
  Activity {
    string id PK
    string action "resource.create | collection.publish | ..."
    string summary "never a person's name"
    string targetId "resource or relation, may be gone"
    int collectionId FK "or workspaceId, never both"
    string workspaceId FK
    int versionId FK
    string userId FK "null once deleted"
    string subjectId FK "who a team change is about"
    string agentName "set when an agent did it"
    string tokenId FK
  }
  Doi {
    string doi PK
    int collectionId FK
    int versionId FK "null for the collection's own"
    datetime registeredOn "null until DataCite accepts it"
    datetime pendingSince "set while there is something to send"
    int attempts
    string lastError
    datetime nextAttemptAt
    datetime lockedUntil
  }
  DoiUpdate {
    string id PK
    string doi FK
    json metadata "the record as sent"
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
- **Collection roles only matter for plain members.** Workspace owners and admins get collection admin rights from their workspace role; `CollectionAccess` rows are for workspace `member`s (plus the creator's own admin row). There is no viewer row: every workspace member can view.
- **Hiding is a preference, not a permission.** `HiddenCollection` records collections a user hid from their own dashboard and search. It grants and removes nothing.
