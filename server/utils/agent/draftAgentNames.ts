/**
 * Resources and relations in a draft that an agent was the last to change.
 * @returns the agent's name by resource or relation id
 */
export default async function draftAgentNames(versionId: number) {
  const latest = await prisma.activity.findMany({
    distinct: ["targetId"],
    orderBy: { created: "desc" },
    select: { agentName: true, targetId: true },
    where: { targetId: { not: null }, versionId },
  });

  return new Map(
    latest.flatMap(({ agentName, targetId }) =>
      agentName && targetId ? [[targetId, agentName] as const] : [],
    ),
  );
}
