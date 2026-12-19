/** Workspaces the signed-in user has been invited to and hasn't answered */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const user = await prisma.user.findUniqueOrThrow({
    select: { emailAddress: true },
    where: { id: session.user.id },
  });

  const invites = await prisma.invite.findMany({
    orderBy: { created: "desc" },
    select: {
      created: true,
      workspace: {
        select: { id: true, title: true, description: true, imageUrl: true },
      },
    },
    where: { emailAddress: user.emailAddress },
  });

  return invites.map(({ created, workspace }) => ({
    ...workspace,
    created: created.toISOString(),
  }));
});
