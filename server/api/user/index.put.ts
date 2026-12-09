import { z } from "zod";

// Optional fields arrive as "" when cleared
const optionalEmail = z
  .string()
  .trim()
  .pipe(z.union([z.literal(""), z.email()]));

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .pipe(z.union([z.literal(""), z.url({ protocol: /^https?$/ })]));

const bodySchema = z
  .object({
    givenName: z.string().trim().min(1).max(100),
    familyName: z.string().trim().max(100),
    affiliation: z.string().trim().max(200),
    contactEmailAddress: optionalEmail,
    website: optionalUrl,
  })
  .strict();

/**
 * Update the signed-in user's public profile details.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) => bodySchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "The provided parameters are invalid",
    });
  }

  const user = await prisma.user.update({
    data: body.data,
    select: { familyName: true, givenName: true },
    where: { id: session.user.id },
  });

  // The header reads the name from the session
  await setUserSession(event, {
    user: {
      ...session.user,
      familyName: user.familyName,
      givenName: user.givenName,
    },
  });

  return {
    statusCode: 200,
    statusMessage: "Profile updated",
  };
});
