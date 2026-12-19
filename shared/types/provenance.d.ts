interface ProvenanceCounts {
  added: number;
  edited: number;
  removed: number;
}

/**
 * What one agent changed in a version, compared to the version before it. The
 * agent is an actor of its own: software, never a contributor or a creator, and
 * not the person whose access it used.
 */
interface AgentProvenance {
  /** The agent's name when it made the changes */
  name: string;
  /**
   * Account id of the person it acted for, or null if their account was already
   * deleted. An id and not a name, so the name goes when the account does.
   * Missing from versions published before it was recorded
   */
  actedForId?: string | null;
  /** Looked up from actedForId when it is shown. Never saved */
  actedForName?: string;
  /** Its first and last change to the draft, as ISO dates */
  from: string;
  to: string;
  relations: ProvenanceCounts;
  resources: ProvenanceCounts;
  /** What kind of actor it is. Missing from versions published before it was recorded */
  type?: "software";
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
