/**
 * The signed-in user's profile, for the profile page.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const user = await prisma.user.findUnique({
    select: {
      id: true,
      givenName: true,
      familyName: true,
      affiliation: true,
      contactEmailAddress: true,
      website: true,
      emailAddress: true,
      emailVerified: true,
      created: true,
      _count: { select: { WorkspaceMember: true } },
    },
    where: { id: session.user.id },
  });

  if (!user) {
    throw createError({
      statusCode: 404,
      statusMessage: "User not found",
    });
  }

  const { _count, ...profile } = user;

  return {
    ...profile,
    workspaceCount: _count.WorkspaceMember,
  };
});
