import { z } from "zod";

// Accounts with a password confirm with it. Accounts made through ORCID have
// none, so they confirm by typing their login email address instead.
const bodySchema = z.union([
  z.object({ password: z.string().min(1) }).strict(),
  z.object({ emailAddress: z.string().trim().toLowerCase() }).strict(),
]);

/**
 * Delete the signed-in user's account. See deleteUserAccount for what happens
 * to their workspaces.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const userId = session.user.id;

  const body = await readValidatedBody(event, (b) => bodySchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Confirm with your password to delete your account",
    });
  }

  // Same limits as login, so this can't be used to guess the password
  rateLimit(event, {
    key: `delete-account:${userId}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  const user = await prisma.user.findUnique({
    select: { emailAddress: true, password: true },
    where: { id: userId },
  });

  if (!user) {
    throw createError({ statusCode: 404, statusMessage: "User not found" });
  }

  if (user.password === null) {
    if (
      !("emailAddress" in body.data) ||
      body.data.emailAddress !== user.emailAddress
    ) {
      throw createError({
        statusCode: 401,
        statusMessage: "That isn't your login email address",
      });
    }
  } else {
    const { valid } = await verifyUserPassword(
      user.password,
      "password" in body.data ? body.data.password : "",
    );

    if (!valid) {
      throw createError({
        statusCode: 401,
        statusMessage: "Incorrect password",
      });
    }
  }

  await deleteUserAccount(userId);

  await clearUserSession(event);

  return {
    message: "Account deleted",
    statusCode: 200,
  };
});
