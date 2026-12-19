import { z } from "zod";

const loginSchema = z.object({
  emailAddress: emailSchema,
  password: z.string().min(8),
});

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_IP = 20;
const MAX_ATTEMPTS_PER_EMAIL_AND_IP = 5;
const MAX_ATTEMPTS_PER_KNOWN_DEVICE = 10;
// Across all unknown devices. High enough that a few bad guesses don't lock the
// owner out of a new device, low enough to stop guessing from many IPs
const MAX_ATTEMPTS_PER_EMAIL = 50;

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (b) => loginSchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing login credentials",
    });
  }

  const { emailAddress } = body.data;
  const ip = getClientIP(event);

  // A browser this account has signed in from gets its own limit, so nobody
  // else's attempts can lock the owner out of it
  const deviceId = await knownDeviceId(event, emailAddress);
  const attemptsKey = deviceId
    ? `login:device:${deviceId}:${emailAddress}`
    : `login:email-ip:${emailAddress}:${ip}`;

  if (!deviceId) {
    rateLimit(event, {
      key: `login:ip:${ip}`,
      limit: MAX_ATTEMPTS_PER_IP,
      windowMs: WINDOW_MS,
    });
  }

  rateLimit(event, {
    key: attemptsKey,
    limit: deviceId
      ? MAX_ATTEMPTS_PER_KNOWN_DEVICE
      : MAX_ATTEMPTS_PER_EMAIL_AND_IP,
    windowMs: WINDOW_MS,
  });

  // Last, so attempts already refused above don't use up the account's limit
  if (!deviceId) {
    rateLimit(event, {
      key: `login:email:${emailAddress}`,
      limit: MAX_ATTEMPTS_PER_EMAIL,
      windowMs: WINDOW_MS,
    });
  }

  // Get the user from the database
  const user = await prisma.user.findUnique({
    where: { emailAddress },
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

  resetRateLimit(attemptsKey);

  // Re-hash when the argon2 parameters have changed since this hash was made
  if (needsRehash) {
    await prisma.user.update({
      data: { password: await hashUserPassword(body.data.password) },
      where: { id: user.id },
    });
  }

  await createUserSession(event, user);
  await rememberDevice(event, emailAddress);

  return sendRedirect(event, "/dashboard");
});
