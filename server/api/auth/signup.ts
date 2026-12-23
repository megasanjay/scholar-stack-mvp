import { z } from "zod";

const signupSchema = z
  .object({
    emailAddress: emailSchema,
    familyName: z.string().trim().min(1).max(MAX_USER_NAME_LENGTH),
    givenName: z.string().trim().min(1).max(MAX_USER_NAME_LENGTH),
    password: newPasswordSchema,
  })
  .refine((data) => !passwordContainsPersonalInfo(data.password, data), {
    message: "Password must not contain your name or email address",
    path: ["password"],
  });

const WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_SIGNUPS_PER_IP = 5;
const MAX_SIGNUPS_PER_EMAIL = 3;

export default defineEventHandler(async (event) => {
  rateLimit(event, {
    key: `signup:ip:${getClientIP(event)}`,
    limit: MAX_SIGNUPS_PER_IP,
    windowMs: WINDOW_MS,
  });

  const body = await readValidatedBody(event, (b) => signupSchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: body.error.issues[0]?.message ?? "Invalid signup details",
    });
  }

  rateLimit(event, {
    key: `signup:email:${body.data.emailAddress}`,
    limit: MAX_SIGNUPS_PER_EMAIL,
    windowMs: WINDOW_MS,
  });

  // Check if the user already exists
  const user = await prisma.user.findUnique({
    where: {
      emailAddress: body.data.emailAddress,
    },
  });

  // Hash before branching so both paths spend the same hashing time
  const hashedPassword = await hashUserPassword(body.data.password);

  // Respond exactly as a successful signup would, so the response doesn't
  // reveal whether the email already has an account
  if (user) {
    return sendRedirect(event, "/login");
  }

  // Create the user, their personal workspace and any workspace memberships
  // they were invited to together, so a failure can't leave a half-made user
  try {
    await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          emailAddress: body.data.emailAddress,
          familyName: body.data.familyName,
          givenName: body.data.givenName,
          password: hashedPassword,
        },
      });

      await tx.workspace.create({
        data: {
          title: "My Personal Workspace",
          description: `Personal workspace for ${body.data.givenName} ${body.data.familyName}`,
          type: "personal",
          WorkspaceMember: {
            create: {
              role: "owner",
              userId: newUser.id,
            },
          },
        },
      });

      await redeemWorkspaceInvites(tx, newUser);
    });
  } catch (error) {
    // The same email was registered a moment ago: answer as above
    if (!isUniqueConstraintError(error)) throw error;
  }

  return sendRedirect(event, "/login");
});
