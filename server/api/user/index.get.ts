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
      imageUrl: true,
      emailAddress: true,
      emailVerified: true,
      created: true,
      // Read only to work out hasPassword below, never returned
      password: true,
      LinkedAccount: {
        select: { providerAccountId: true },
        where: { provider: "orcid" },
      },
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

  const { _count, LinkedAccount, password, ...profile } = user;

  return {
    ...profile,
    hasPassword: password !== null,
    orcid: LinkedAccount[0]?.providerAccountId ?? null,
    workspaceCount: _count.WorkspaceMember,
  };
});
