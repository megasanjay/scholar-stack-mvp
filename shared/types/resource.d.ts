interface ResourceType {
  id: string;
  // Set when an agent was the last to change it in this draft
  agentName?: string | null;
  // What the draft changed since the last published version
  changes?: DraftFieldChange[];
  // Null unless the draft added or edited it
  identifierCheck?: IdentifierCheck | null;
  title: string;
  versionLabel: string | null;
  description: string;
  resourceType: string;
  resourceSubType?: string | null;
  identifierType: string | null;
  action?: string;
  filledIn?: boolean;
  identifier: string;
  created: string;
  updated: string;
}

interface ResourcesListItemChild {
  label: string;
  value: string;
}

type ResourcesListItemChildren = Array<ResourcesListItemChild>;

interface ResourcesListItem {
  label: string;
  value: string;
  versionLabel?: string | null;
  action: string | null;
}

type ResourcesList = Array<ResourcesListItem>;
