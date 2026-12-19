/**
 * Users who work on a collection: its admins and editors, plus the owners and
 * admins of the workspace it lives in (they have implicit access).
 * Used to pick who gets notified about collection-wide events.
 *
 * @param roles - Pass ["admin"] for only those who can publish
 */
export default async function collectionTeamUserIds(
  collectionId: number,
  workspaceId: string,
  excludeUserId?: string,
  roles: string[] = ["admin", "editor"],
) {
  const [collectionMembers, workspaceAdmins] = await Promise.all([
    prisma.collectionAccess.findMany({
      select: { userId: true },
      where: {
        collectionId,
        role: { in: roles },
        // A role only counts while the user is still in the workspace
        user: { WorkspaceMember: { some: { workspaceId } } },
      },
    }),
    prisma.workspaceMember.findMany({
      select: { userId: true },
      where: { role: { in: ["owner", "admin"] }, workspaceId },
    }),
  ]);

  const userIds = new Set(
    [...collectionMembers, ...workspaceAdmins].map((member) => member.userId),
  );

  if (excludeUserId) {
    userIds.delete(excludeUserId);
  }

  return [...userIds];
}
