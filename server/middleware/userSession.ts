/**
 * The session cookie is sealed, so it can't be forged, but on its own it would
 * work forever. Drop it unless its Session row still exists: logging out or
 * deleting the account removes the row, which also ends any copy of the cookie.
 *
 * Runs before every route, so routes can keep using requireUserSession.
 */
export default defineEventHandler(async (event) => {
  // Reading a session with no cookie would create an empty one
  if (!getCookie(event, useRuntimeConfig(event).session.name)) return;

  const { secure, user } = await getUserSession(event);

  if (!user) return;

  const session = secure?.sessionId
    ? await prisma.session.findUnique({
        select: { expires: true, userId: true },
        where: { id: secure.sessionId },
      })
    : null;

  if (
    !session ||
    session.userId !== user.id ||
    session.expires.getTime() <= Date.now()
  ) {
    await clearUserSession(event);
  }
});
