export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  const role = await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const members = await prisma.workspaceMember.findMany({
    include: { user: true },
    where: { workspaceId: workspaceid },
  });

  // Only the people who manage invitations see who was invited
  const invitedMembers =
    role === "member"
      ? []
      : await prisma.invite.findMany({
          where: { workspaceId: workspaceid },
        });

  return {
    invitedMembers: invitedMembers.map((member) => ({
      id: member.emailAddress,
      created: member.created.toISOString(),
    })),
    members: members.map((member) => ({
      id: member.user.id,
      name: `${member.user.givenName} ${member.user.familyName}`,
      created: member.created.toISOString(),
      emailAddress: member.user.emailAddress,
      imageUrl: member.user.imageUrl,
      role: member.role,
    })),
  };
});
