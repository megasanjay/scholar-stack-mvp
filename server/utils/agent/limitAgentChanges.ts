import type { H3Event } from "h3";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Refuse a change with a 429 once the token has made its share for the last 24
 * hours. Counts the activity log, which has every change an agent makes, so the
 * limit holds across restarts and servers.
 *
 * Requests sent at the same moment can pass it by a few, which is fine: it is
 * there to stop a looping agent from filling the database.
 */
export default async function limitAgentChanges(
  event: H3Event,
  tokenId: string,
) {
  if (event.method === "GET" || event.method === "HEAD") return;

  // An agent that reached the limit can still say it is done. Review requests
  // have their own limit
  if (getRequestURL(event).pathname.endsWith("/review-request")) return;

  const now = Date.now();

  // Found only when the limit is reached. The next change is allowed once this
  // one is a day old
  const blocking = await prisma.activity.findFirst({
    orderBy: { created: "desc" },
    select: { created: true },
    skip: MAX_AGENT_CHANGES_PER_DAY - 1,
    where: { created: { gt: new Date(now - DAY_MS) }, tokenId },
  });

  if (!blocking) return;

  setResponseHeader(
    event,
    "Retry-After",
    Math.max(1, Math.ceil((blocking.created.getTime() + DAY_MS - now) / 1000)),
  );

  throw createError({
    statusCode: 429,
    statusMessage: `This agent has reached its limit of ${MAX_AGENT_CHANGES_PER_DAY} changes in 24 hours`,
  });
}
