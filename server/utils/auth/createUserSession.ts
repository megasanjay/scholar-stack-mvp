import type { H3Event } from "h3";
import type { User } from "#shared/generated/client";

/**
 * Start a session for a user who has already proven who they are. Every
 * sign-in method (password, ORCID) goes through here so the session always
 * carries the same fields.
 *
 * Replaces the whole session, so nothing left over from before sign-in (a
 * pending ORCID sign-up, say) carries into it.
 */
export default async function createUserSession(
  event: H3Event,
  user: Pick<
    User,
    "emailAddress" | "emailVerified" | "familyName" | "givenName" | "id"
  >,
) {
  await replaceUserSession(event, {
    loggedInAt: new Date(),
    user: {
      id: user.id,
      emailAddress: user.emailAddress,
      emailVerified: user.emailVerified,
      familyName: user.familyName,
      givenName: user.givenName,
    },
    userSessionField: "",
  });
}
