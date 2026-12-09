import { z } from "zod";
import { compare } from "bcrypt";

const loginSchema = z.object({
  emailAddress: z.string().email(),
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
  const emailKey = `login:email:${body.data.emailAddress.trim().toLowerCase()}`;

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

  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid email address or password",
    });
  }

  // Check if the password matches
  if (!(await compare(body.data.password, user.password))) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid email address or password",
    });
  }

  resetRateLimit(emailKey);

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
