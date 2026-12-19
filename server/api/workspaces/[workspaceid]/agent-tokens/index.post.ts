import { z } from "zod";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Collections the activity log names before it only counts them */
const MAX_LOGGED_TITLES = 5;

const bodySchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_AGENT_TOKEN_NAME_LENGTH),
    allCollections: z.boolean(),
    collectionIds: z.array(z.number().int().positive()).max(1000),
    expiresInDays: z.literal(AGENT_TOKEN_LIFETIMES),
  })
  .strict()
  .refine((body) => body.allCollections || body.collectionIds.length > 0);

/** Create an agent token. The response is the only time the token is shown. */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  const role = await workspaceMinMemberPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const parsedBody = bodySchema.safeParse(await readBody(event));

  if (!parsedBody.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "The provided parameters are invalid",
    });
  }

  const { name, allCollections, expiresInDays } = parsedBody.data;

  if (allCollections && role === "member") {
    throw createError({
      statusCode: 403,
      statusMessage:
        "Only workspace owners and admins can give an agent every collection",
    });
  }

  const collectionIds = allCollections
    ? []
    : [...new Set(parsedBody.data.collectionIds)];

  let scope = "every collection";

  if (!allCollections) {
    const titles = new Map(
      (await agentCollections(workspaceid, user.id, role)).map(
        ({ id, title }) => [id, title],
      ),
    );

    if (collectionIds.some((id) => !titles.has(id))) {
      throw createError({
        statusCode: 403,
        statusMessage: "You can only choose collections you can edit",
      });
    }

    const more = collectionIds.length - MAX_LOGGED_TITLES;

    scope = [
      ...collectionIds.slice(0, MAX_LOGGED_TITLES).map((id) => titles.get(id)),
      ...(more > 0 ? [`${more} more`] : []),
    ].join(", ");
  }

  rateLimit(event, {
    key: `agent-token:create:${user.id}`,
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });

  const { hint, token, tokenHash } = createAgentToken();

  await prisma.$transaction(async (tx) => {
    await tx.agentToken.create({
      data: {
        name,
        AgentTokenCollection: {
          create: collectionIds.map((collectionId) => ({ collectionId })),
        },
        allCollections,
        expires: new Date(Date.now() + expiresInDays * DAY_MS),
        hint,
        tokenHash,
        userId: user.id,
        workspaceId: workspaceid,
      },
    });

    await logActivity(tx, event, {
      action: "agentToken.create",
      summary: `${name}: ${scope}, for ${expiresInDays} days`,
      workspaceId: workspaceid,
    });
  });

  setResponseHeader(event, "Cache-Control", "no-store");

  return { statusCode: 201, token };
});
