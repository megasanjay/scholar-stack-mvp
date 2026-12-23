# Publishing a collection

The publish page calls `GET /api/collections/:id/validate` to list problems, then `POST /api/collections/:id/publish`. Publishing locks the draft, runs validation again and does everything else in one transaction, so no edit can go out unchecked.

## Validation (`validateCollectionDraftVersion`)

```mermaid
flowchart TD
  A["Load the one unpublished version<br/>with resources + relations"] --> B{"How many drafts?"}
  B -- "0" --> E404["404 no draft"]
  B -- ">1" --> E500["500 multiple drafts"]
  B -- "1" --> C["For each resource"]
  C --> C1["title, identifier, identifierType,<br/>resourceType present"]
  C --> C2["identifierType + identifier + versionLabel<br/>unique in the draft"]
  A --> D["For each relation"]
  D --> D1["internal: source ≠ target"]
  D --> D2["no duplicate source + target + type<br/>(internal checks both directions, external<br/>compares targetType + normalized target)"]
  D --> D3["IsNewVersionOf / IsPreviousVersionOf / IsVersionOf:<br/>versionLabel on source (and target if internal)"]
  D --> D4["internal: no explicit mirror pair<br/>(mirror comes from relation-type.json)"]
  D -.- D0["relations marked delete are skipped"]
  C1 & C2 & D1 & D2 & D3 & D4 --> R{"Any errors?"}
  R -- yes --> Bad["{ valid: false, errors: [...] }<br/>shown on /publish"]
  R -- no --> Good["{ valid: true }"]
```

## Publish

```mermaid
sequenceDiagram
  autonumber
  actor A as Collection admin
  participant UI as /collections/:id/publish
  participant API as POST publish
  participant V as validateCollectionDraftVersion
  participant DB as Postgres (one $transaction)

  A->>UI: Publish
  UI->>API: request
  API->>API: requireUserSession + collectionMinAdminPermission
  API->>DB: BEGIN
  API->>DB: lockDraftVersion (waits for edits being saved, holds back new ones)
  API->>V: validate draft, in the transaction
  alt invalid
    API->>DB: ROLLBACK
    API-->>UI: 422 Collection is not valid
  end
  API->>DB: find draft with resources + relations
  alt no written changelog, autoChangelog on
    API->>API: generate changelog from the draft's changes
  else no written changelog, autoChangelog off
    API->>DB: ROLLBACK
    API-->>UI: 422 write a changelog
  end
  API->>DB: collectionNextVersionName (next name after last published)
  API->>DB: draftProvenance (draft's actions + its activity entries)<br/>before either is cleared
  API->>DB: updateMany draft SET published, name, publishedOn, provenance<br/>WHERE id AND published = false
  alt count ≠ 1 (someone else published first)
    API->>DB: ROLLBACK
    API-->>UI: 409 already being published
  end
  opt DOIs are set up
    API->>DB: queueDois (new version, collection, previous version)
  end
  API->>DB: delete resources with action = delete
  API->>DB: clear action + originalResourceId on create/update/clone
  API->>DB: delete relations with action = delete
  API->>DB: clear action + originalRelationId on the other relations
  API->>DB: collectionNewVersion → clone published version into a new Draft
  API->>DB: COMMIT
  API-->>UI: 201 success
  API--)API: syncCollectionDois in the background (20-dois.md)
  Note over UI: Version is public at /view/v{versionId}
```

## Provenance

Activity entries are pruned after a year, so publishing saves a summary in `Version.provenance` ([VersionProvenance](../../shared/types/provenance.d.ts)). It is written once, in the publish transaction, and never changed.

- **Contents:** for each agent its name, that it is software, who it acted for, the dates of its first and last change, and how many resources and relations it added, edited and removed; the name of the person who published; and which of the version's resources an agent added, including those carried over from earlier versions.
- **What counts** is the draft's final state ([buildProvenance](../../shared/utils/provenance.ts)). Something added and removed again doesn't. A resource an agent added stays the agent's after a person edits it, unlike the label in the draft. Agents are told apart by name and by who they acted for, so two people's agents with the same name stay separate, and one that got a new token stays the same.
- **For members only.** The pages where a draft's resources and relations are reviewed show what agents changed so far (`GET .../provenance/draft`), the publish page previews the record, and the Activity page lists it for every published version (`GET .../provenance`). It isn't on the public pages, in the public API or in exports. The Prisma client leaves the column out unless a query selects it ([prisma.ts](../../server/utils/prisma.ts)), so routes that return whole versions don't expose it.
- **`null` means not recorded**, not "no agents": the version was published earlier, or by a script. Resources agents added in such a version are not counted in later ones.
- **An agent is its own actor**: software, not a contributor. Its access comes from the person who created its token, but its changes are never counted as theirs, and it is never added to a version's creators.
- **Who an agent acted for** is saved as an account id (`actedForId`) and the name is looked up when shown ([nameAgentOwners](../../server/utils/provenance/nameAgentOwners.ts)), so it becomes "Deleted user" with the account. Versions published before this was recorded don't have it.
- **The approver's name is stored**, unlike in the activity log, so the approver's name outlives their account. The publish page says so.

## Discarding the draft

```mermaid
flowchart LR
  A["DELETE /api/collections/:id/version<br/>(collection admin)"] --> T["$transaction"]
  T --> B["delete draft version<br/>(resources + relations cascade)"]
  B --> C["collectionNewVersion:<br/>re-clone latest published<br/>or create an empty draft"]
```
