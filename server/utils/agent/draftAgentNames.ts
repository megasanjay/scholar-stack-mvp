/**
 * Resources and relations in a draft that an agent was the last to change.
 * @returns the agent's name by resource or relation id
 */
export default async function draftAgentNames(versionId: number) {
  // DISTINCT ON keeps the newest entry of each target. Prisma's `distinct` would
  // load the draft's whole activity log first
  const latest = await kysely()
    .selectFrom("Activity")
    .distinctOn("targetId")
    .select(["agentName", "targetId"])
    .where("versionId", "=", versionId)
    .where("targetId", "is not", null)
    .orderBy("targetId")
    .orderBy("created", "desc")
    .execute();

  return new Map(
    latest.flatMap(({ agentName, targetId }) =>
      agentName && targetId ? [[targetId, agentName] as const] : [],
    ),
  );
}
