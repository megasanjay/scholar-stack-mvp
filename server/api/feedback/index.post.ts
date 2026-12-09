const USER_AGENT_MAX = 512;

/**
 * Save feedback from the /feedback page. Open to everyone; a signed-in user is
 * linked to their feedback.
 */
export default defineEventHandler(async (event) => {
  // Public endpoint, so cap it per IP to keep spam out of the table
  rateLimit(event, {
    key: `feedback:ip:${getClientIP(event)}`,
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });

  const body = await readValidatedBody(event, (b) =>
    feedbackSchema.strict().safeParse(b),
  );

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "The provided parameters are invalid",
    });
  }

  const session = await getUserSession(event);
  const { allowContact, area, category, email, message, rating, subject } =
    body.data;

  await prisma.feedback.create({
    data: {
      area: area ?? "",
      category,
      email,
      // There is no way to reply without an address
      allowContact: allowContact && email !== "",
      message,
      rating: rating ?? null,
      subject,
      userAgent: (getRequestHeader(event, "user-agent") ?? "").slice(
        0,
        USER_AGENT_MAX,
      ),
      userId: session.user?.id ?? null,
    },
  });

  return {
    statusCode: 201,
    statusMessage: "Feedback received",
  };
});
