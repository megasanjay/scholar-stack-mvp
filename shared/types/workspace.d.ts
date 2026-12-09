interface APIResponseWorkspaceCollectionItem {
  id: number;

  title: string;
  description: string;
  imageUrl: string;

  created: string;
  updated: string;

  version: Version | null;

  /** Name of the latest published version, or null if never published */
  publishedVersionName: string | null;
}

interface APIResponseWorkspace {
  id: string;

  title: string;
  description: string;

  type: "personal" | "organization";

  collections: APIResponseWorkspaceCollectionItem[];

  hiddenCollectionsCount: number;

  memberCount: number;
}

interface Workspace {
  id: string;
  title: string;
  description: string;
  type: "personal" | "organization";
  created: string;
}

type Workspaces = Array<Workspace>;
