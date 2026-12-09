import { z } from "zod";

const bodySchema = z
  .object({
    password: z.string().min(1),
  })
  .strict();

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
      statusMessage: "Your password is required to delete your account",
    });
  }

  // Same limits as login, so this can't be used to guess the password
  rateLimit(event, {
    key: `delete-account:${userId}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  const user = await prisma.user.findUnique({
    select: { password: true },
    where: { id: userId },
  });

  const { valid } = await verifyUserPassword(
    user?.password,
    body.data.password,
  );

  if (!user || !valid) {
    throw createError({
      statusCode: 401,
      statusMessage: "Incorrect password",
    });
  }

  await deleteUserAccount(userId);

  await clearUserSession(event);

  return {
    message: "Account deleted",
    statusCode: 200,
  };
});
