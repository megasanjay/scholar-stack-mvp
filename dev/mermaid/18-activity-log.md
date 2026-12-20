# Activity log

Who changed what. It covers people and the agents acting as them. It is a history of the work, not a way to monitor people: page views, logins and searches are never recorded.

There are two logs in one `Activity` table. An entry has either a `collectionId` or a `workspaceId`:

| Log                                                                                            | Where                                        | Who can see it           |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------ |
| Collection: changes inside it                                                                  | `/collections/:collectionid/activity`        | Members of its workspace |
| Workspace: its people, access, details, which collections it holds and when they are published | `/workspaces/:workspaceid/settings/activity` | Its owners and admins    |

Both pages use [ActivityFeed.vue](../../app/components/activity/ActivityFeed.vue) and `activityPage`. Changes inside collections are not repeated in the workspace's log, where they would bury changes to access. Publishing is the exception, as it makes work public.

```mermaid
sequenceDiagram
  autonumber
  actor W as Person or agent
  participant API as API route
  participant DB as Postgres

  W->>API: change something
  API->>API: permission check
  API->>DB: BEGIN
  API->>DB: make the change
  API->>DB: logActivity: create Activity row
  API->>DB: COMMIT
  Note over API,DB: Both are saved or neither is
```

## Recorded in a collection

| Action                                                           | When                                        | Summary                      |
| ---------------------------------------------------------------- | ------------------------------------------- | ---------------------------- |
| `collection.create`, `collection.import`                         | A collection is made                        | Import: how many resources   |
| `collection.update`                                              | Details or settings are saved with a change | Names of the changed details |
| `collection.publish`, `collection.discard`                       | A draft is published or discarded           | Publish: the version's name  |
| `collection.move`, `move.request`, `move.cancel`, `move.decline` | A move and its request                      | Request: the destination     |
| `creators.update`, `changelog.update`                            | Saved with a change                         |                              |
| `resource.*`, `relation.*`                                       | Added, edited, removed, restored            | Title, or relation type      |
| `editor.add`, `editor.remove`, `admin.add`, `admin.remove`       | The collection's team changes               | None: see below              |
| `review.request`                                                 | An agent finishes                           | What the agent wrote         |

## Recorded in a workspace

| Action                                         | When                                                                                  | Summary                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `workspace.create`, `workspace.update`         | Created, or saved with a change                                                       | Update: names of the changed details                   |
| `invite.create`, `invite.cancel`               | An invitation is sent or cancelled                                                    | None: the email address is not stored                  |
| `member.join`, `member.leave`, `member.remove` | Someone joins (accepting an invitation, or signing up with one), leaves or is removed | None                                                   |
| `workspaceAdmin.add`, `workspaceAdmin.remove`  | An admin is added or removed                                                          | None                                                   |
| `owner.promote`                                | The only owner deletes their account and an admin takes over                          | None                                                   |
| `owner.transfer`                               | The owner hands the workspace to an admin                                             | None                                                   |
| `agentToken.create`, `agentToken.revoke`       | An agent is given access, or loses it                                                 | Token name, and on create its collections and lifetime |
| `collection.createIn`, `collection.importIn`   | A collection is created or imported                                                   | Title                                                  |
| `collection.publishIn`                         | A collection in it is published                                                       | Title and the version's name                           |
| `collection.delete`                            | A collection is deleted, and its own log with it                                      | Title                                                  |
| `collection.moveOut`, `collection.moveIn`      | A collection moves, in both workspaces' logs                                          | Title and the other workspace                          |

Personal workspaces have this log too. With one person in them, it is mostly agents given or losing access, and what happens to its collections.

## Not recorded

- **Declined invitations.** Inviting deliberately doesn't show whether an email address has an account, and naming who declined would.
- Hiding a collection, which only affects the person who does it.
- Values before and after an edit.
- Anything scripts write straight to the database: seeding, curated imports, workspace slugs.
- Agent tokens that expire, or stop working because their owner left.

## Adding an action

1. Add it to `ACTIVITY_LABELS` in [shared/utils/activity.ts](../../shared/utils/activity.ts), worded to follow a name.
2. Call [logActivity](../../server/utils/activity/logActivity.ts) in the transaction that makes the change. It works out who made the request. Pass either a `collectionId` or a `workspaceId`. Use `recordActivity` only when nobody is signed in yet, as during sign-up.
3. Add it to the table above.

## Privacy

- **Who can see it:** see the table at the top (`collectionMinViewerPermission`, `workspaceMinAdminPermission`). Neither log is part of the public pages or exports, and agents can't read them.
- **Names are looked up, not stored.** Entries point to the person who made a change (`userId`) and, for team changes, the one it was about (`subjectId`). Deleting an account clears both, and the log shows "Deleted user". Don't put a person's name in `summary`, or it would outlive their account. A published version's [provenance](07-publish.md#provenance) does keep its approver's name.
- **Email addresses are never shown.** Someone without a name is an "Unnamed user".
- **A collection's log belongs to it.** It moves with it to another workspace, whose members can then see the earlier history, and is deleted with it.
- **A workspace's log stays with the workspace**, including entries about collections and people that have left.

## Retention

[scripts/prune-activity.ts](../../scripts/prune-activity.ts) (`pnpm scripts:prune:activity`) deletes collection entries older than a year. A [GitHub Actions workflow](../../.github/workflows/prune-activity.yml) runs it every Sunday, using the `DATABASE_URL` repository secret. It can also be started by hand, where it only counts entries unless `dry-run` is unchecked.

Entries of a draft that is still open are kept, because they label what agents changed and publishing works out the version's permanent [provenance](07-publish.md#provenance) from them. Workspace entries are kept for as long as the workspace exists.
