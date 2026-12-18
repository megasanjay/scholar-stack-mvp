# Resource IDs

A resource has three IDs because two things are versioned separately: the collection that lists it, and the resource itself. Each new collection version copies its resources into new rows, while a new release of a dataset or paper is added as a new resource.

| ID | Field | What it identifies | When it changes |
| --- | --- | --- | --- |
| Internal ID | `id` | One row: this resource in one collection version | Every copy into a new collection version gets a new one |
| Canonical ID | `canonicalId` | The same resource across collection versions | Never; copies keep it |
| Lineage ID | `lineageId` | The `canonicalId` of the older resource this one is a new version of | Set when a new resource version is added; copies keep it |

A newly added resource uses its `id` as its `canonicalId`, so the two match until it is copied. A null `lineageId` means the resource is not recorded as a new version of another one.

## Example

```mermaid
flowchart LR
  subgraph V1["Collection version 1"]
    a1["Dataset, release 1<br/>id A<br/>canonicalId A<br/>lineageId null"]
  end
  subgraph V2["Collection version 2"]
    a2["Dataset, release 1<br/>id B<br/>canonicalId A<br/>lineageId null"]
    b2["Dataset, release 2<br/>id C<br/>canonicalId C<br/>lineageId A"]
  end
  subgraph V3["Collection version 3"]
    a3["Dataset, release 1<br/>id D<br/>canonicalId A<br/>lineageId null"]
    b3["Dataset, release 2<br/>id E<br/>canonicalId C<br/>lineageId A"]
  end
  a1 -- "copy" --> a2
  a2 -- "copy" --> a3
  b2 -- "copy" --> b3
  b2 -. "new version of" .-> a2
  b3 -. "new version of" .-> a3
```

This example keeps both releases listed. With `replaceCurrent`, release 1 is marked `delete` when release 2 is added.

## Which ID to use

- **Open or edit a resource in one collection version:** `id`.
- **Find the same resource in other collection versions:** match on `canonicalId`.
- **Find the release a resource follows:** find the resource whose `canonicalId` equals this one's `lineageId`, in the same collection version (`versionId`).
- **Find newer releases of a resource:** find resources whose `lineageId` equals this one's `canonicalId`, in the same collection version.

Two other fields are easy to confuse with these:

- `originalResourceId` is the `id` of the row a copy was made from, so it points back one collection version.
- `identifier` is the public identifier, such as a DOI.

## Where they are set

- New resource: [resources/index.post.ts](../../server/api/collections/%5Bcollectionid%5D/resources/index.post.ts)
- New version of a resource: [new-version.post.ts](../../server/api/collections/%5Bcollectionid%5D/resources/%5Bresourceid%5D/new-version.post.ts), with the full flow in [08-resource-new-version.md](08-resource-new-version.md)
- Copies into a new collection version: [collectionNewVersion.ts](../../server/utils/collection/collectionNewVersion.ts)
