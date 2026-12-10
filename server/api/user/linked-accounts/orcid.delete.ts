/**
 * Disconnect ORCID from the signed-in account. Refused for an account with no
 * password, which would have no way left to sign in.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const user = await prisma.user.findUnique({
    select: { password: true },
    where: { id: session.user.id },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  if (user.password === null) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "You sign in with ORCID, so it can't be disconnected from your account.",
    });
  }

  const { count } = await prisma.linkedAccount.deleteMany({
    where: { provider: "orcid", userId: session.user.id },
  });

  return { unlinked: count > 0 };
});
