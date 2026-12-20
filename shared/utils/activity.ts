/**
 * Everything the activity log records, worded to follow a name: "Jane Doe added
 * a resource". Team changes name the person they are about with {person}.
 */
const ACTIVITY_LABELS = {
  // In a collection
  "admin.add": "made {person} a collection admin",
  "admin.remove": "removed {person} as a collection admin",
  "changelog.update": "edited the changelog",
  "collection.create": "created the collection",
  "collection.discard": "discarded the draft",
  "collection.import": "imported the collection",
  "collection.move": "moved the collection to another workspace",
  "collection.publish": "published a version",
  "collection.update": "edited the collection's details",
  "creators.update": "edited the creators",
  "editor.add": "added {person} as an editor",
  "editor.remove": "removed {person} as an editor",
  "move.cancel": "withdrew a move request",
  "move.decline": "declined a move request",
  "move.request": "asked to move the collection",
  "relation.create": "added a relation",
  "relation.delete": "removed a relation",
  "relation.restore": "restored a relation",
  "relation.update": "updated a relation",
  "resource.create": "added a resource",
  "resource.delete": "removed a resource",
  "resource.newVersion": "added a new version of a resource",
  "resource.restore": "restored a resource",
  "resource.update": "updated a resource",
  "review.request": "asked for a review",

  // In a workspace
  "agentToken.create": "gave an agent access",
  "agentToken.revoke": "revoked an agent's access",
  "collection.createIn": "created a collection",
  "collection.delete": "deleted a collection",
  "collection.importIn": "imported a collection",
  "collection.moveIn": "moved a collection into this workspace",
  "collection.moveOut": "moved a collection out of this workspace",
  "collection.publishIn": "published a collection",
  "invite.cancel": "cancelled an invitation",
  "invite.create": "invited someone",
  "member.join": "joined the workspace",
  "member.leave": "left the workspace",
  "member.remove": "removed {person} from the workspace",
  "owner.promote": "left, which made {person} the owner",
  "owner.transfer": "transferred ownership to {person}",
  "workspace.create": "created the workspace",
  "workspace.update": "edited the workspace's details",
  "workspaceAdmin.add": "made {person} a workspace admin",
  "workspaceAdmin.remove": "removed {person} as a workspace admin",
} as const;

export type ActivityAction = keyof typeof ACTIVITY_LABELS;

/** Shown for someone whose account no longer exists */
export const DELETED_USER_NAME = "Deleted user";

/**
 * What happened, e.g. "added Jane Doe as an editor"
 * @param person - Who a team change is about
 */
export const activityLabel = (action: string, person?: string | null) =>
  (ACTIVITY_LABELS[action as ActivityAction] ?? "made a change").replace(
    "{person}",
    () => person || "a deleted user",
  );
