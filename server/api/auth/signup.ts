import { z } from "zod";

const signupSchema = z.object({
  emailAddress: emailSchema,
  familyName: z.string(),
  givenName: z.string(),
  password: z.string().min(8),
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
      statusMessage: "Missing login credentials",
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

  const newUser = await prisma.user.create({
    data: {
      emailAddress: body.data.emailAddress,
      familyName: body.data.familyName,
      givenName: body.data.givenName,
      password: hashedPassword,
    },
  });

  if (!newUser) {
    throw createError({
      statusCode: 500,
      statusMessage: "Error creating user",
    });
  }

  // Create a personal workspace for the user
  const workspace = await prisma.workspace.create({
    data: {
      title: "My Personal Workspace",
      description: `Personal workspace for ${body.data.givenName} ${body.data.familyName}`,
      personal: true,
      type: "personal",
      WorkspaceMember: {
        create: {
          admin: false,
          owner: true,
          userId: newUser.id,
        },
      },
    },
  });

  if (!workspace) {
    throw createError({
      statusCode: 500,
      statusMessage: "Error creating workspace",
    });
  }

  return sendRedirect(event, "/login");
});
