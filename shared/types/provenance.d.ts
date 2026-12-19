interface ProvenanceCounts {
  added: number;
  edited: number;
  removed: number;
}

/** What one agent changed in a version, compared to the version before it */
interface AgentProvenance {
  /** The agent's name when it made the changes */
  name: string;
  /** Its first and last change to the draft, as ISO dates */
  from: string;
  to: string;
  relations: ProvenanceCounts;
  resources: ProvenanceCounts;
}

/**
 * Where a published version's content came from, saved in Version.provenance
 * when it is published. It must make sense on its own, as the activity log it
 * is worked out from is pruned. Only for the workspace's members, never shown publicly.
 */
interface VersionProvenance {
  agents: AgentProvenance[];
  /** Name of the person who published it. Kept if their account is deleted */
  approvedBy: string;
  /**
   * canonicalIds of this version's resources that an agent added, in this
   * version or an earlier one
   */
  agentResourceIds: string[];
  resourceCount: number;
}
