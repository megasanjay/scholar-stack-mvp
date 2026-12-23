# Notifications

Notifications are rows in `Notification`, written in the same transaction as the change they describe. The inbox (`/inbox`) reads `GET /api/notifications`, marks rows read or unread with `POST /api/notifications/:id`, and deletes them with `DELETE`.

The list comes in pages of 50, newest first: unread by default, archived with `read=true`, and the next page with `cursor`. `unreadCount` counts every unread notification, not just the page. The header badge uses it.

```mermaid
flowchart LR
  subgraph Workspace
    a1["Invited (has an account)"] --> n1["→ invited user"]
    a5["Invitation accepted"] --> n5["→ WS owners/admins"]
    a2["Member removed by someone else"] --> n2["→ removed user"]
    a3["Promoted to WS admin"] --> n3["→ that user"]
    a6["Made WS owner by a transfer"] --> n6["→ that user"]
    a4["WS admin removed"] --> n4["→ that user"]
  end
  subgraph Collection team
    b1["Added as editor"] --> m1["→ that user"]
    b2["Removed as editor by someone else"] --> m2["→ that user"]
    b3["Promoted to collection admin"] --> m3["→ that user"]
    b4["Collection admin removed"] --> m4["→ that user"]
    b5["Collection deleted"] --> m5["→ collectionTeamUserIds:<br/>coll. admins + editors +<br/>WS owners/admins, minus actor"]
  end
  subgraph Agents
    d1["Agent requests a review"] --> q1["→ coll. admins + WS owners/admins<br/>+ the user it acts as"]
    d2["Agent's token expires in 7, 3, 2 or 1 days,<br/>or has expired (daily script)"] --> q2["→ the user it acts as"]
  end
  subgraph Move requests
    c1["Request created (pending)"] --> o1["→ destination owners/admins"]
    c2["Accepted / declined"] --> o2["→ requester"]
    c4["Closed on accept: requester no longer<br/>owns the source workspace"] --> o4["→ requester"]
    c3["Withdrawn"] --> o3["→ destination owners/admins<br/>+ requester if someone else withdrew"]
  end
```

```mermaid
stateDiagram-v2
  direction LR
  [*] --> unread: created with a change
  unread --> read: mark-as-read
  read --> unread: mark-as-unread
  unread --> [*]: DELETE
  read --> [*]: DELETE
```
