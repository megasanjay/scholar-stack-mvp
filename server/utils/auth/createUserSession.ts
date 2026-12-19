import type { H3Event } from "h3";
import type { User } from "#shared/generated/client";

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/**
 * Start a session for a user who has already proven who they are. Every
 * sign-in method (password, ORCID) goes through here so the session always
 * carries the same fields.
 *
 * Replaces the whole session, so nothing left over from before sign-in (a
 * pending ORCID sign-up, say) carries into it. The Session row is what lets
 * server/middleware/userSession.ts end it later.
 */
export default async function createUserSession(
  event: H3Event,
  user: Pick<
    User,
    "emailAddress" | "emailVerified" | "familyName" | "givenName" | "id"
  >,
) {
  const { secure } = await getUserSession(event);

  // Clean up the session being replaced and this user's expired ones
  await prisma.session.deleteMany({
    where: {
      OR: [
        { expires: { lte: new Date() }, userId: user.id },
        ...(secure?.sessionId ? [{ id: secure.sessionId }] : []),
      ],
    },
  });

  const session = await prisma.session.create({
    data: {
      expires: new Date(Date.now() + SESSION_LIFETIME_MS),
      userId: user.id,
    },
    select: { id: true },
  });

  await replaceUserSession(event, {
    secure: { sessionId: session.id },
    loggedInAt: new Date(),
    user: {
      id: user.id,
      emailAddress: user.emailAddress,
      emailVerified: user.emailVerified,
      familyName: user.familyName,
      givenName: user.givenName,
    },
  });
}
