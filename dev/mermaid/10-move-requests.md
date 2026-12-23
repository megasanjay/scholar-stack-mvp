# Moving a collection to another workspace

Only the owner of the collection's current workspace can move it, to another workspace they belong to. Moving takes it away from everyone else, like deleting it, so admins can't. If they are also an owner or admin of the destination, the move happens at once; otherwise the destination's owners and admins approve it.

```mermaid
sequenceDiagram
  autonumber
  actor R as Requester<br/>(owner of source WS)
  participant API as POST collections/:id/move-request
  participant DB as Postgres
  actor D as Destination admins/owners
  participant DAPI as POST workspaces/:to/move-requests/:rid

  R->>API: { workspaceId: to }
  API->>API: workspaceMinOwnerPermission on source
  alt to == current workspace
    API-->>R: 400
  else requester not a member of destination
    API-->>R: 403
  end
  Note over API,DB: Both transactions below start with lockCollectionForMove:<br/>409 if a pending request exists or the collection has left the source.<br/>The lock makes simultaneous requests wait for each other

  alt requester is owner/admin of destination
    API->>DB: $transaction: lock + moveCollectionToWorkspace +<br/>MoveRequest(status accepted, responder = requester)
    API-->>R: 200 status moved
  else requester is a plain member there
    API->>DB: $transaction: lock + MoveRequest(pending) +<br/>Notification to each destination owner/admin
    API-->>R: 201 status requested
    D->>DAPI: accept or decline
    DAPI->>DB: collection still in fromWorkspace?
    alt moved elsewhere meanwhile (accept)
      DAPI->>DB: status cancelled
      DAPI-->>D: 409 request closed
    end
    DAPI->>DB: BEGIN
    DAPI->>DB: accept: requester still owns the source? (row locked)
    alt no longer the owner (accept)
      DAPI->>DB: status cancelled + Notification to requester, COMMIT
      DAPI-->>D: 409 request closed
    end
    DAPI->>DB: claim: updateMany status WHERE status = pending
    alt count = 0
      DAPI-->>D: 409 already decided
    end
    opt accept
      DAPI->>DB: moveCollectionToWorkspace
    end
    DAPI->>DB: Notification to requester (accepted / declined)
    DAPI->>DB: COMMIT
  end
```

The destination's list and the collection's settings both return `requesterIsOwner`. When it is false they warn that the request can't be accepted, and the list disables Accept. The check on accept is still what enforces it.

## Request states

```mermaid
stateDiagram-v2
  [*] --> pending: plain member of destination asks
  [*] --> accepted: requester is admin/owner<br/>of destination (instant move)
  pending --> accepted: destination admin accepts
  pending --> declined: destination admin declines
  pending --> cancelled: source owner withdraws<br/>(DELETE move-request)
  pending --> cancelled: accept attempted after<br/>collection moved elsewhere<br/>or requester stopped owning the source
  accepted --> [*]
  declined --> [*]
  cancelled --> [*]
```

## What `moveCollectionToWorkspace` changes

```mermaid
flowchart TD
  A["updateMany Collection SET workspaceId = to<br/>WHERE id AND workspaceId = from"] --> B{"count = 0?"}
  B -- yes --> X["409 collection no longer in source"]
  B -- no --> C["Plain members of the destination keep<br/>their CollectionAccess rows"]
  C --> D["Every other access row is deleted<br/>(not in destination, or already admin/owner there)"]
  D --> H["HiddenCollection rows of users<br/>outside the destination are deleted"]
  H --> E["URLs unchanged: /collections/:id<br/>resolves the workspace per request"]
```
