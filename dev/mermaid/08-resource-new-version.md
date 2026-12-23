# New version of a resource

When a dataset or paper gets a new release (new DOI), editors add it as a **new version** of the existing resource instead of editing the identifier. Two ids track identity:

- `canonicalId`: the same resource across collection versions. Clones keep it.
- `lineageId`: on a new resource version, the `canonicalId` of the resource it supersedes.

```mermaid
sequenceDiagram
  autonumber
  actor E as Editor
  participant API as POST resources/:rid/new-version
  participant DB as Postgres

  E->>API: identifier, identifierType, versionLabel,<br/>cloneRelations, replaceCurrent
  API->>API: editor permission, zod, validateIdentifier
  API->>DB: load draft + resources + relations
  alt resource action = create
    API-->>E: 400 Resource is new (just edit it)
  else action = delete
    API-->>E: 400 marked for deletion
  else same identifier or same versionLabel
    API-->>E: 400 needs a different one
  end
  API->>DB: BEGIN
  API->>DB: lock the draft
  alt identifier + versionLabel already in the draft
    API-->>E: 409 with the existing resourceId
  end
  API->>DB: create Resource (action create,<br/>canonicalId = new id, lineageId = old canonicalId,<br/>title/type copied)
  opt cloneRelations
    API->>DB: copy relations where old resource is SOURCE<br/>(skip ones marked delete, or whose target is),<br/>action create
  end
  opt replaceCurrent
    API->>DB: mark old resource action = delete
  end
  API->>DB: COMMIT
  API-->>E: 201 { resourceId }
```

## Identity across versions

```mermaid
flowchart LR
  subgraph V1["Published 2026.40.0"]
    a1["Dataset v1<br/>id r1, canonical r1"]
  end
  subgraph V2["Published 2026.45.0"]
    a2["Dataset v1 (clone)<br/>id r2, canonical r1"]
    b2["Dataset v2<br/>id r3, canonical r3,<br/>lineage r1"]
  end
  subgraph D["Draft"]
    b3["Dataset v2 (clone)<br/>id r4, canonical r3,<br/>lineage r1,<br/>originalResource r3"]
  end
  a1 -. "same canonicalId" .-> a2
  a2 -. "lineageId" .-> b2
  b2 -. "same canonicalId" .-> b3
```

In the example, `replaceCurrent` was off in 2026.45.0, so both releases stayed listed. The draft shows only the v2 clone for brevity; the v1 clone is there too unless it was marked `delete`.
