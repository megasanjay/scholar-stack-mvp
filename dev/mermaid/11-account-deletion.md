# Deleting an account

`DELETE /api/user` calls `deleteUserAccount(userId)` in one transaction, then clears the session. No collection is ever lost: a workspace that would be left with collections and nobody to own them goes to the **ghost** account (`id = "ghost"`, which can't log in, sign up or be invited).

```mermaid
flowchart TD
  Start["deleteUserAccount(userId)"] --> G{"userId == ghost?"}
  G -- yes --> X["400 ghost cannot be deleted"]
  G -- no --> Loop["For each workspace the user is in"]
  Loop --> O{"Other members?"}
  O -- none --> Cols{"Holds collections?"}
  Cols -- no --> DelWS["Delete the workspace"]
  Cols -- yes --> Ghost["ensureGhostUser<br/>ghost becomes owner"]
  O -- yes --> Own{"User is owner and<br/>no other owner?"}
  Own -- no --> Next["Nothing to do"]
  Own -- yes --> Adm{"Any admin?"}
  Adm -- yes --> Promote["Oldest admin becomes owner"]
  Adm -- no --> Refuse["400 You are the only owner of X.<br/>Make another member an admin first.<br/>(whole transaction rolls back)"]
  DelWS & Ghost & Next & Promote --> More{"More workspaces?"}
  More -- yes --> Loop
  More -- no --> DelUser["Delete User row"]
  DelUser --> Cascade["Cascades: WorkspaceMember, CollectionAccess,<br/>Starred, Notification, move requests made"]
  Cascade --> Clear["clearUserSession → /login"]
```

Once the transaction is saved, the user's uploaded image and those of the deleted workspaces are removed from storage.

Agent tokens cascade too, so the person's agents stop working. Their entries in the [activity log](18-activity-log.md) stay, shown as "Deleted user". Versions they published keep their name as the approver, in the version's [provenance](07-publish.md#provenance). Where their agents contributed, it keeps the agent's name and shows "Deleted user" as who it acted for. Workspaces with other members also record that someone left, and who became the owner if the only owner did.
