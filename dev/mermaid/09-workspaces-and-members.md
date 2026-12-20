# Workspaces, members and collections

Every user gets a **personal** workspace at signup (no other members allowed). Users can create **organization** workspaces, which they own and can invite people into. Collections always live in exactly one workspace.

## Creating things

```mermaid
flowchart TD
  Signup["Signup"] --> PW["Personal workspace<br/>type personal, user = owner"]
  NewWS["POST /api/workspaces<br/>(any signed-in user)"] --> OW["Organization workspace<br/>type organization, creator = owner"]

  PW & OW --> NewCol["POST /api/workspaces/:id/collections<br/>(any workspace member)"]
  NewCol --> T1["$transaction"]
  T1 --> C1["Collection<br/>random DiceBear image"]
  T1 --> C2["CollectionAccess: creator = admin"]
  T1 --> C3["collectionNewVersion → empty Draft<br/>with title + description"]

  PW & OW --> Imp["POST /api/workspaces/:id/collection-import<br/>(any member)"]
  Imp --> V["zod: must be this app's JSON export<br/>(format + formatVersion markers)<br/>validate identifiers"]
  V --> T2["$transaction: Collection + admin access +<br/>Draft with metadata, resources, relations"]
```

## Inviting a member

```mermaid
sequenceDiagram
  autonumber
  actor A as Workspace admin
  participant API as POST /workspaces/:id/members
  participant DB as Postgres

  A->>API: { user: email }
  API->>API: protectRoute, zod emailSchema, workspaceMinAdminPermission
  API->>DB: is workspace personal?
  alt personal
    API-->>A: 400 cannot invite to personal workspace
  end
  API->>DB: already a member, or already invited?
  alt yes
    API-->>A: 400
  else
    API->>DB: create Invite(email, workspace)
    API-->>A: "Invitation sent" (same whether or not they have an account)
    opt account exists
      API->>DB: Notification "Workspace invitation"
    end
  end
```

Someone with an account accepts or declines on their dashboard (`GET /api/user/invites`, `POST /api/user/invites/:workspaceid`). Someone without one joins when they sign up with the invited email. Both go through `redeemWorkspaceInvites`. Pending invites are listed in `GET members`, for owners and admins only, and can be cancelled with `DELETE members/invitation`.

## Workspace roles

```mermaid
stateDiagram-v2
  direction LR
  [*] --> member: added via invite<br/>(admin)
  [*] --> owner: created the workspace
  member --> admin: POST members/admin<br/>(owner only)
  admin --> member: DELETE members/admin<br/>(owner only)
  member --> [*]: DELETE members<br/>(admin, or self-leave)
  admin --> [*]: DELETE members
  admin --> owner: POST members/owner<br/>(owner only, organization workspaces)
  owner --> admin: transferred ownership<br/>to an admin
  owner --> [*]: account deletion only<br/>(cannot be removed)
  admin --> owner: owner deletes account,<br/>oldest admin promoted
```

> Removing someone from a workspace, or leaving it, also deletes their `CollectionAccess` rows and agent tokens there, so nothing comes back if they are re-added.

`POST members/owner` swaps the two roles in one transaction, so a workspace always has an owner. The new owner must already be an admin, and is notified.

## Hiding collections from your dashboard

```mermaid
flowchart LR
  H["PUT collections/:id/hide<br/>(viewer+)"] --> U{"Has CollectionAccess row?"}
  U -- yes --> S["set hidden = true"]
  U -- no --> N["create viewer row with hidden = true"]
  UH["PUT collections/:id/unhide"] --> D["delete hidden viewer-only rows,<br/>set hidden = false on others"]
  S & N --> L["Workspace page lists it under<br/>settings → hidden collections"]
```

## History

Invitations, members joining and leaving, and role changes are recorded in the workspace's [activity log](18-activity-log.md), which its owners and admins can see.
