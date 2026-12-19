export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  await collectionMinViewerPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  // Get the workspace members who are plain members (not admins or owners) of the workspace
  const workspaceMembers = await prisma.workspaceMember.findMany({
    select: {
      user: {
        select: {
          emailAddress: true,
          familyName: true,
          givenName: true,
          imageUrl: true,
        },
      },
      userId: true,
    },
    where: {
      role: "member",
      workspaceId: workspaceid,
    },
  });

  const collectionAcessTeamUserIds = await prisma.collectionAccess.findMany({
    select: { userId: true },
    where: { collectionId, role: { in: ["admin", "editor"] } },
  });

  // remove workspace members who are already collection admins or editors
  const viewers = workspaceMembers.filter(
    (member) =>
      !collectionAcessTeamUserIds.some(
        (collectionMember) => collectionMember.userId === member.userId,
      ),
  );

  return viewers.map((viewer) => ({
    email_address: viewer.user.emailAddress,
    imageUrl: viewer.user.imageUrl,
    label: `${viewer.user.givenName} ${viewer.user.familyName}`,
    value: viewer.userId,
  }));
});
