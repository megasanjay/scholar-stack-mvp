import { z } from "zod";

const HOUR_MS = 60 * 60 * 1000;

const bodySchema = z
  .object({
    summary: z.string().trim().min(1).max(MAX_REVIEW_SUMMARY_LENGTH),
  })
  .strict();

/**
 * An agent has finished its changes to the draft: notify the people who can
 * publish it, and whoever the agent acts as.
 */
export default defineEventHandler(async (event) => {
  const { agent, userId } = await requireUserOrAgent(event);

  await collectionMinEditorPermission(event);

  if (!agent) {
    throw createError({
      statusCode: 400,
      statusMessage: "Only agents can request a review",
    });
  }

  const parsedBody = bodySchema.safeParse(await readBody(event));

  if (!parsedBody.success) {
    throw createError({
      statusCode: 400,
      statusMessage: `Send a summary of 1 to ${MAX_REVIEW_SUMMARY_LENGTH} characters`,
    });
  }

  const { collectionId, workspaceId } = await collectionContext(event);

  const version = await prisma.version.findFirst({
    select: { id: true, collectionTitle: true },
    where: { collectionId, published: false },
  });

  if (!version) {
    throw createError({
      statusCode: 404,
      statusMessage: "No draft version found",
    });
  }

  // One per run is plenty. Stops a looping agent from flooding inboxes
  rateLimit(event, {
    key: `agent-review:${agent.id}:${collectionId}`,
    limit: 5,
    windowMs: HOUR_MS,
  });

  const { summary } = parsedBody.data;
  const title = version.collectionTitle || "Untitled collection";

  // Counted from the draft, as the summary is only what the agent says
  const agentNames = await draftAgentNames(version.id);
  const changedItems = {
    select: { id: true },
    where: { action: { not: "clone" }, versionId: version.id },
  };

  const [resources, internalRelations, externalRelations] = await Promise.all([
    prisma.resource.findMany(changedItems),
    prisma.internalRelation.findMany(changedItems),
    prisma.externalRelation.findMany(changedItems),
  ]);

  const countByAgents = (items: { id: string }[]) =>
    items.filter(({ id }) => agentNames.has(id)).length;

  const resourceCount = countByAgents(resources);
  const relationCount =
    countByAgents(internalRelations) + countByAgents(externalRelations);

  const page =
    resourceCount === 0 && relationCount > 0 ? "relations" : "resources";
  const filter = resourceCount + relationCount > 0 ? "?changes=agents" : "";

  const recipients = new Set([
    ...(await collectionTeamUserIds(collectionId, workspaceId, undefined, [
      "admin",
    ])),
    userId,
  ]);

  await prisma.$transaction(async (tx) => {
    await tx.notification.createMany({
      data: [...recipients].map((recipient) => ({
        title: "An agent's changes are ready for review",
        body: `The agent "${agent.name}" updated the draft of "${title}". Its summary:\n\n${summary}\n\nChanged by agents in this draft: resources ${resourceCount}, relations ${relationCount}.`,
        type: "info",
        url: `/collections/${collectionId}/${page}${filter}`,
        userId: recipient,
      })),
    });

    await logActivity(tx, event, {
      action: "review.request",
      collectionId,
      summary,
      versionId: version.id,
    });
  });

  return {
    statusCode: 201,
    statusMessage: "Review requested",
  };
});
