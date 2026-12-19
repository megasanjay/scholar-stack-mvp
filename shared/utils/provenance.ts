interface DraftItem {
  id: string;
  action: string | null;
}

interface ProvenanceSource {
  approvedBy: string;
  /** The draft's activity entries about a resource or relation, oldest first */
  entries: {
    action: string;
    agentName: string | null;
    created: Date;
    targetId: string | null;
  }[];
  /** agentResourceIds of the version published before this one */
  previousAgentResourceIds: string[];
  relations: (DraftItem & { sourceId: string; targetId?: string })[];
  resources: (DraftItem & { canonicalId: string })[];
}

const noCounts = (): ProvenanceCounts => ({ added: 0, edited: 0, removed: 0 });

const hasCounts = ({ added, edited, removed }: ProvenanceCounts) =>
  added + edited + removed > 0;

/**
 * What agents contributed to a draft, from its state and its activity entries.
 * Call it before publishing clears the draft's actions.
 *
 * Only what is left in the draft counts: something added and removed again
 * doesn't. An item an agent added stays the agent's when a person edits it, and
 * one it edited counts for every agent that did. Agents are told apart by name,
 * so one that was given a new token stays the same agent.
 */
export const buildProvenance = ({
  approvedBy,
  entries,
  previousAgentResourceIds,
  relations,
  resources,
}: ProvenanceSource): VersionProvenance => {
  const agents = new Map<string, AgentProvenance>();
  const entriesByTarget = new Map<string, typeof entries>();

  for (const entry of entries) {
    if (entry.targetId) {
      const list = entriesByTarget.get(entry.targetId) ?? [];

      list.push(entry);
      entriesByTarget.set(entry.targetId, list);
    }

    if (!entry.agentName) continue;

    const at = entry.created.toISOString();
    const agent = agents.get(entry.agentName);

    if (agent) {
      agent.to = at;
    } else {
      agents.set(entry.agentName, {
        name: entry.agentName,
        from: at,
        relations: noCounts(),
        resources: noCounts(),
        to: at,
      });
    }
  }

  /** The entry that added an item. Imported and copied items have none */
  const addedBy = (id: string) =>
    entriesByTarget
      .get(id)
      ?.find(({ action }) => /\.(create|newVersion)$/.test(action));

  const count = (
    kind: "relations" | "resources",
    item: DraftItem,
    creator: string | null | undefined,
  ) => {
    const history = entriesByTarget.get(item.id) ?? [];
    const add = (name: string, change: keyof ProvenanceCounts) => {
      const agent = agents.get(name);

      if (agent) agent[kind][change]++;
    };

    if (item.action === "delete") {
      const removal = history.findLast(({ action }) =>
        action.endsWith(".delete"),
      );

      if (removal?.agentName) add(removal.agentName, "removed");

      return;
    }

    if (item.action !== "create" && item.action !== "update") return;

    if (item.action === "create" && creator) add(creator, "added");

    const editors = new Set(
      history.flatMap(({ action, agentName }) =>
        action.endsWith(".update") && agentName && agentName !== creator
          ? [agentName]
          : [],
      ),
    );

    for (const name of editors) add(name, "edited");
  };

  const kept = resources.filter(({ action }) => action !== "delete");
  const keptIds = new Set(kept.map(({ id }) => id));
  const agentResourceIds = new Set(previousAgentResourceIds);

  for (const resource of resources) {
    const creator = addedBy(resource.id)?.agentName;

    count("resources", resource, creator);

    if (resource.action === "create" && creator) {
      agentResourceIds.add(resource.canonicalId);
    }
  }

  for (const relation of relations) {
    // Relations go with their resources, which is not a change of its own
    if (
      !keptIds.has(relation.sourceId) ||
      (relation.targetId && !keptIds.has(relation.targetId))
    ) {
      continue;
    }

    // Relations copied to a new version of a resource have no entry of their
    // own. They came with the resource
    const creation = addedBy(relation.id) ?? addedBy(relation.sourceId);

    count("relations", relation, creation?.agentName);
  }

  return {
    agentResourceIds: kept
      .map(({ canonicalId }) => canonicalId)
      .filter((id) => agentResourceIds.has(id)),
    agents: [...agents.values()].filter(
      (agent) => hasCounts(agent.resources) || hasCounts(agent.relations),
    ),
    approvedBy,
    resourceCount: kept.length,
  };
};

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

const day = (date: string) => date.slice(0, 10);

/** "12 resources added, 1 relation removed" */
export const describeAgentChanges = (agent: AgentProvenance) =>
  (
    [
      ["resource", agent.resources],
      ["relation", agent.relations],
    ] as const
  )
    .flatMap(([word, counts]) =>
      (["added", "edited", "removed"] as const)
        .filter((change) => counts[change] > 0)
        .map((change) => `${plural(counts[change], word)} ${change}`),
    )
    .join(", ");

/** When an agent worked on the draft: one day, or the first and the last */
export const agentChangeDates = ({ from, to }: AgentProvenance) =>
  day(from) === day(to) ? day(from) : `${day(from)} to ${day(to)}`;
