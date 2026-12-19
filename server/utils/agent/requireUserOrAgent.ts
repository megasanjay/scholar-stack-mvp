import type { H3Event } from "h3";

interface Agent {
  id: string;
  name: string;
  allCollections: boolean;
  collectionIds: number[];
  expires: Date;
  workspaceId: string;
}

interface UserOrAgent {
  /** Set when an agent token made the request, null for a signed-in user */
  agent: Agent | null;
  /** The signed-in user, or the one the agent acts as */
  userId: string;
}

const REQUESTS_PER_MINUTE = 120;
const LAST_USED_PRECISION_MS = 60 * 1000;

// Several checks run per request: look the token up, and count it, once
const cache = new WeakMap<H3Event, Promise<UserOrAgent>>();

const resolve = async (event: H3Event): Promise<UserOrAgent> => {
  const authorization = getRequestHeader(event, "authorization");
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];

  if (!token) {
    const { user } = await requireUserSession(event);

    return { agent: null, userId: user.id };
  }

  const now = new Date();

  // A bad token is refused even when the request also has a session cookie
  const agentToken = await prisma.agentToken.findUnique({
    include: { AgentTokenCollection: { select: { collectionId: true } } },
    where: { tokenHash: hashAgentToken(token) },
  });

  if (!agentToken || agentToken.expires <= now) {
    throw createError({
      statusCode: 401,
      statusMessage: "The agent token is invalid, expired or revoked",
    });
  }

  // With both, a change could be allowed as one and logged as the other
  if (
    getCookie(
      event,
      useRuntimeConfig(event).session.name ?? USER_SESSION_COOKIE_NAME,
    ) &&
    (await getUserSession(event)).user
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: "Send either an agent token or a session cookie, not both",
    });
  }

  rateLimit(event, {
    key: `agent:${agentToken.id}`,
    limit: REQUESTS_PER_MINUTE,
    windowMs: 60 * 1000,
  });

  await limitAgentChanges(event, agentToken.id);

  if (
    !agentToken.lastUsed ||
    now.getTime() - agentToken.lastUsed.getTime() > LAST_USED_PRECISION_MS
  ) {
    // updateMany: the token may have been revoked since it was read
    await prisma.agentToken.updateMany({
      data: { lastUsed: now },
      where: { id: agentToken.id },
    });
  }

  return {
    agent: {
      id: agentToken.id,
      name: agentToken.name,
      allCollections: agentToken.allCollections,
      collectionIds: agentToken.AgentTokenCollection.map(
        ({ collectionId }) => collectionId,
      ),
      expires: agentToken.expires,
      workspaceId: agentToken.workspaceId,
    },
    userId: agentToken.userId,
  };
};

/**
 * Like requireUserSession, but also accepts an agent token
 * (`Authorization: Bearer ...`).
 *
 * This is what opens a route to agents: routes that call requireUserSession
 * stay closed to them. Only use it in routes that read or edit a draft, never
 * for publishing, deleting collections, members or settings, and follow it
 * with a collection permission check, which also applies the token's limits.
 */
export default function requireUserOrAgent(
  event: H3Event,
): Promise<UserOrAgent> {
  const cached = cache.get(event);

  if (cached) {
    return cached;
  }

  const result = resolve(event);

  cache.set(event, result);

  return result;
}
