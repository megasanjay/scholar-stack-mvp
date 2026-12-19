# Permissions

Two layers of roles:

- **Workspace role** (`WorkspaceMember.role`): `owner` > `admin` > `member`.
- **Collection role** (`CollectionAccess.role`): `admin` > `editor` > `viewer`. Only matters for plain workspace `member`s; workspace owners and admins are treated as collection admins everywhere in their workspace.

Collection routes don't carry a workspace id. `collectionContext(event)` looks up the collection's current workspace once per request (cached in a `WeakMap`), so a collection keeps its URLs after it moves.

## Effective collection role

```mermaid
flowchart TD
  Start["User + collection"] --> Ctx["collectionContext:<br/>collection → workspaceId<br/>(404 if missing)"]
  Ctx --> WM{"WorkspaceMember row<br/>for that workspace?"}
  WM -- "owner / admin" --> CAdmin["Collection ADMIN"]
  WM -- member --> CA{"CollectionAccess row?"}
  WM -- "not a member" --> CA2{"CollectionAccess row?"}
  CA -- admin --> CAdmin
  CA -- editor --> CEditor["Collection EDITOR"]
  CA -- "viewer / none" --> CViewer["Collection VIEWER<br/>(any workspace member can view)"]
  CA2 -- "admin / editor / viewer" --> CViewer2["VIEWER only via<br/>collectionMinViewerPermission"]
  CA2 -- none --> Deny["401"]
```

## Checks used by routes

```mermaid
flowchart LR
  subgraph Workspace checks
    WMm["workspaceMinMemberPermission<br/>any role"]
    WMa["workspaceMinAdminPermission<br/>owner or admin"]
    WMo["workspaceMinOwnerPermission<br/>owner"]
  end
  subgraph Collection checks
    CMv["collectionMinViewerPermission<br/>workspace member OR any CollectionAccess"]
    CMe["collectionMinEditorPermission<br/>ws owner/admin OR access admin/editor"]
    CMa["collectionMinAdminPermission<br/>ws owner/admin OR access admin"]
  end

  WMm --> r1["GET workspace, members, hidden list<br/>POST create collection"]
  WMa --> r2["invite / remove members, cancel invites<br/>import collection<br/>list + answer move requests<br/>create / cancel a collection move request"]
  WMo --> r3["edit workspace<br/>promote / demote workspace admins<br/>delete never-published collection"]
  CMv --> r4["GET collection, version, resources, relations,<br/>creators, members, validate<br/>hide / unhide on own dashboard"]
  CMe --> r5["add / edit / delete resources<br/>new resource version<br/>add / edit / delete relations<br/>edit creators, changelog"]
  CMa --> r6["publish, discard draft<br/>edit collection settings<br/>add / remove editors, promote to admin<br/>view move request"]
```

Agent tokens go through the same viewer and editor checks as the user they act as, plus the token's own limits: see [17-agent-access.md](17-agent-access.md).

## Role matrix

| Action                                      | WS owner | WS admin | WS member + coll. admin | WS member + coll. editor | WS member (no access row) |
| ------------------------------------------- | :------: | :------: | :---------------------: | :----------------------: | :-----------------------: |
| View collection                             |    ✅    |    ✅    |           ✅            |            ✅            |            ✅             |
| Edit draft (resources, relations, creators) |    ✅    |    ✅    |           ✅            |            ✅            |            ❌             |
| Publish / discard draft / settings          |    ✅    |    ✅    |           ✅            |            ❌            |            ❌             |
| Manage collection team                      |    ✅    |    ✅    |           ✅            |            ❌            |            ❌             |
| Create collection                           |    ✅    |    ✅    |           ✅            |            ✅            |            ✅             |
| Request a collection move                   |    ✅    |    ✅    |           ❌            |            ❌            |            ❌             |
| Invite / remove workspace members           |    ✅    |    ✅    |           ❌            |            ❌            |            ❌             |
| Delete never-published collection           |    ✅    |    ❌    |           ❌            |            ❌            |            ❌             |
| Edit workspace, manage WS admins            |    ✅    |    ❌    |           ❌            |            ❌            |            ❌             |

## Collection team changes

Only plain workspace members can get collection roles; owners and admins already have full access.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Viewer: workspace member<br/>(implicit, or row with hidden flag)
  Viewer --> Editor: POST members/editors
  Editor --> Viewer: DELETE members/editors
  Editor --> Admin: PUT members/admin<br/>(only editors can be promoted)
  Admin --> Editor: DELETE members/publishers
  note right of Admin
    The collection's creator
    starts as admin
  end note
```
