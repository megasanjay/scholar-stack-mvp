import { z } from "zod";

const bodySchema = z
  .object({
    emailAddress: emailSchema,
    familyName: z.string().trim().max(100),
    givenName: z.string().trim().min(1).max(100),
  })
  .strict();

/**
 * Finish signing up after ORCID confirmed the iD. Creates an account with no
 * password, connected to that iD, so it signs in through ORCID.
 */
export default defineEventHandler(async (event) => {
  rateLimit(event, {
    key: `signup:ip:${getClientIP(event)}`,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });

  const flow = await readOrcidFlow(event);

  if (flow?.stage !== "signup" || !flow.orcid) {
    throw createError({
      statusCode: 410,
      statusMessage: "Your ORCID sign-in expired. Please start again.",
    });
  }

  const { orcid } = flow;
  const session = await getUserSession(event);

  if (session.user) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "You're already signed in. Connect ORCID from your profile instead.",
    });
  }

  const body = await readValidatedBody(event, (b) => bodySchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: body.error.issues[0]?.message ?? "Invalid signup details",
    });
  }

  const { emailAddress, familyName, givenName } = body.data;

  // Unlike password signup, this says when the email is taken: the person has
  // to know to sign in with their password and connect ORCID from their
  // profile instead. Only someone who just signed in with ORCID gets here, and
  // the rate limit above stops it being used to check many addresses.
  // Accounts are never merged by email.
  const existingConflict = createError({
    statusCode: 409,
    statusMessage:
      "An account with this email address already exists. Sign in with your password, then connect ORCID from your profile.",
  });

  const [existingUser, existingLink] = await Promise.all([
    prisma.user.findUnique({ select: { id: true }, where: { emailAddress } }),
    prisma.linkedAccount.findUnique({
      select: { id: true },
      where: {
        provider_providerAccountId: {
          provider: "orcid",
          providerAccountId: orcid,
        },
      },
    }),
  ]);

  if (existingLink) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "This ORCID iD already has an account. Sign in with ORCID instead.",
    });
  }

  if (existingUser) {
    throw existingConflict;
  }

  // The address ORCID itself reported as verified counts as verified here.
  // Compared with the sealed cookie, never with anything the browser sent.
  const emailVerified =
    !!flow.orcidEmailVerified && flow.orcidEmail === emailAddress;

  let user;

  try {
    // Create the user, their ORCID link, their personal workspace and any
    // workspace memberships they were invited to together, so a failure
    // can't leave a half-made user
    user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          emailAddress,
          emailVerified,
          emailVerifiedAt: emailVerified ? new Date() : null,
          familyName,
          givenName,
          LinkedAccount: {
            create: { provider: "orcid", providerAccountId: orcid },
          },
          password: null,
        },
      });

      await tx.workspace.create({
        data: {
          title: "My Personal Workspace",
          description:
            `Personal workspace for ${givenName} ${familyName}`.trim(),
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

      return newUser;
    });
  } catch (error) {
    // The same email or iD was registered a moment ago
    if (isUniqueConstraintError(error)) throw existingConflict;

    throw error;
  }

  await createUserSession(event, user);
  await clearOrcidFlow(event);

  return { statusCode: 201, statusMessage: "Account created" };
});
