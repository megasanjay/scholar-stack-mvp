/**
 * Adds the name of the person each agent acted for, to show a provenance. The
 * saved record only has their account id. Don't save the result.
 */
export default async function nameAgentOwners<
  T extends VersionProvenance | null,
>(provenances: T[]): Promise<T[]> {
  const ids = new Set(
    provenances.flatMap((provenance) =>
      (provenance?.agents ?? []).flatMap(({ actedForId }) => actedForId ?? []),
    ),
  );

  const users = ids.size
    ? await prisma.user.findMany({
        select: { id: true, familyName: true, givenName: true },
        where: { id: { in: [...ids] } },
      })
    : [];

  const names = new Map(
    users.map((user) => [user.id, activityPersonName(user)]),
  );

  return provenances.map(
    (provenance) =>
      provenance && {
        ...provenance,
        agents: provenance.agents.map((agent) =>
          // Not recorded, which is not the same as a deleted account
          agent.actedForId === undefined
            ? agent
            : {
                ...agent,
                actedForName:
                  names.get(agent.actedForId ?? "") ?? DELETED_USER_NAME,
              },
        ),
      },
  );
}
