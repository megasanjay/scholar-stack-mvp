# Collection versions

A collection always has exactly one **draft** (unpublished version). Publishing freezes the draft under a calendar version name (`year.week.counter`, from `shared/utils/nextVersionName.ts`; the week is the ISO week in UTC, and the year is the one that week belongs to) and immediately clones it into a fresh draft. Published versions can never be edited or deleted, because DOIs may point at them.

```mermaid
stateDiagram-v2
  [*] --> Draft: collection created<br/>(collectionNewVersion, empty draft)
  [*] --> Draft: collection imported<br/>(draft filled from JSON export)

  Draft --> Draft: edit resources, relations,<br/>creators, metadata, changelog
  Draft --> Draft: discard draft<br/>(DELETE version: delete + re-clone<br/>from latest published)
  Draft --> Published: publish<br/>(valid, admin)
  Published --> [*]: frozen forever

  state Published {
    direction LR
    named: name = year.week.counter
    named --> served: public at /view/v{versionId}<br/>latest at /view/c{collectionId}
  }

  Draft --> Deleted: delete collection<br/>(only if nothing was ever published,<br/>workspace owner)
  Deleted --> [*]
```

## What `collectionNewVersion` does

Called when a collection is created, after every publish, and after a draft is discarded.

The caller passes the title and description. Discarding a draft passes those of the latest published version, or the draft's own if nothing was ever published.

```mermaid
flowchart TD
  A["collectionNewVersion(collectionId, title, description, tx?)"] --> B["Latest version by created desc"]
  B --> C{"Any version?"}
  C -- no --> D["Create empty Draft<br/>→ 201"]
  C -- yes --> E{"Latest is published?"}
  E -- no --> F["Return the existing draft<br/>→ 200"]
  E -- yes --> G{"Any other unpublished<br/>version?"}
  G -- yes --> H["422 multiple drafts"]
  G -- no --> I["Create Draft copying creators, keywords,<br/>license, website, dates, funding,<br/>education, positions"]
  I --> J["Clone every Resource<br/>action = clone<br/>originalResourceId = published id<br/>canonicalId / lineageId kept"]
  J --> K["Map published resource id → clone id"]
  K --> L["Clone ExternalRelations<br/>sourceId remapped, action = clone"]
  K --> M["Clone InternalRelations<br/>source + target remapped, action = clone"]
  L --> N["→ 201"]
  M --> N
```
