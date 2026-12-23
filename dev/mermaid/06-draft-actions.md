# Draft actions on resources and relations

Every resource and relation in a draft carries an `action` that records how it differs from the last published version. The UI uses it to show badges and the changelog; publishing uses it to decide what to keep.

| action   | Meaning                                                    |
| -------- | ---------------------------------------------------------- |
| `clone`  | Copied unchanged from the last published version           |
| `update` | Copied from the last published version, then edited        |
| `create` | New in this draft                                          |
| `delete` | Copied from the last published version, marked for removal |
| `null`   | In a published version (publishing clears actions)         |

## Resources

```mermaid
stateDiagram-v2
  [*] --> clone: new draft cloned from<br/>published version
  [*] --> create: POST resources<br/>or new-version.post

  clone --> update: PUT resource<br/>(title, description, type;<br/>identifier + versionLabel locked)
  update --> update: PUT resource
  create --> create: PUT resource<br/>(anything editable)

  clone --> delete: DELETE resource<br/>(marked, kept)
  update --> delete: DELETE resource
  create --> [*]: DELETE resource<br/>(row removed)

  clone --> published: publish
  update --> published: publish
  create --> published: publish
  delete --> [*]: publish<br/>(row removed)

  published: action = null<br/>(frozen in the published version)
```

A published resource's identifier and version label can't change in a draft. To point at a new DOI or release, create a new version of the resource instead (see [08-resource-new-version.md](08-resource-new-version.md)).

Adding a resource whose identifier and version label are already in the draft is refused with a 409 (`requireUniqueResource`), including when the existing one is marked `delete`: restore it instead. For agents, another version label doesn't make it a different resource. The same goes for a relation with the same source, target and type (`requireUniqueRelation`), also when editing or restoring one. An outside target is the same when its identifier type matches and its identifier does after normalizing, so letter case doesn't matter (`externalRelationKey`). Between two resources in the collection, the same type or its mirror in the other direction is refused too, unless the existing relation is marked `delete`.

Every change to a draft first locks its version (`lockDraftVersion`), so it can't land in a version that is being published. It gets a 409 if the draft was published or discarded.

## Relations (internal and external)

```mermaid
stateDiagram-v2
  [*] --> clone: new draft cloned
  [*] --> create: POST relations

  clone --> update: PUT relation<br/>(differs from original)
  update --> clone: PUT relation<br/>(edited back to original)
  create --> create: PUT relation

  clone --> delete: DELETE relation
  update --> delete: DELETE relation
  create --> [*]: DELETE relation<br/>(row removed)

  delete --> clone: PATCH (restore)<br/>matches original
  delete --> update: PATCH (restore)<br/>differs from original

  note right of create
    PUT that switches internal to or from external
    replaces the relation: the old one is
    deleted (or marked delete if cloned)
    and a new one is created
  end note

  delete --> [*]: publish (row removed)
```

## Where relations can point

```mermaid
flowchart LR
  R1["Resource A<br/>(source, in draft,<br/>action ≠ delete,<br/>action ≠ null)"]
  R2["Resource B<br/>(same draft,<br/>action ≠ delete)"]
  X["Outside identifier<br/>DOI / URL / ORCID / ..."]
  R1 -- "InternalRelation<br/>type e.g. IsCitedBy<br/>resourceType from B" --> R2
  R1 -- "ExternalRelation<br/>type + targetType + resourceType" --> X
```
