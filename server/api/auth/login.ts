import { z } from "zod";

const loginSchema = z.object({
  emailAddress: emailSchema,
  password: z.string().min(8),
});

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_IP = 20;
const MAX_ATTEMPTS_PER_EMAIL = 5;

export default defineEventHandler(async (event) => {
  rateLimit(event, {
    key: `login:ip:${getClientIP(event)}`,
    limit: MAX_ATTEMPTS_PER_IP,
    windowMs: WINDOW_MS,
  });

  const body = await readValidatedBody(event, (b) => loginSchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing login credentials",
    });
  }

  // Limit guesses against a single account, even when spread across IPs
  const emailKey = `login:email:${body.data.emailAddress}`;

  rateLimit(event, {
    key: emailKey,
    limit: MAX_ATTEMPTS_PER_EMAIL,
    windowMs: WINDOW_MS,
  });

  // Get the user from the database
  const user = await prisma.user.findUnique({
    where: {
      emailAddress: body.data.emailAddress,
    },
  });

  // Always hashes, even for unknown emails, so response time doesn't reveal
  // whether the email has an account
  const { needsRehash, valid } = await verifyUserPassword(
    user?.password,
    body.data.password,
  );

  if (!user || !valid) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid email address or password",
    });
  }

  resetRateLimit(emailKey);

  // Re-hash when the argon2 parameters have changed since this hash was made
  if (needsRehash) {
    await prisma.user.update({
      data: { password: await hashUserPassword(body.data.password) },
      where: { id: user.id },
    });
  }

  // Create a new session for the user
  const userData = {
    id: user.id,
    emailAddress: user.emailAddress,
    emailVerified: user.emailVerified,
    familyName: user.familyName,
    givenName: user.givenName,
  };

  await setUserSession(event, {
    loggedInAt: new Date(),
    user: userData,
    userSessionField: "",
  });

  return sendRedirect(event, "/dashboard");
});
