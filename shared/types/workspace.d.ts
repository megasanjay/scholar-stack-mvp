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

  /** "" when none was uploaded */
  imageUrl: string;

  type: "personal" | "organization";

  /** Public org page handle (/org/<slug>), assigned by a platform admin */
  slug: string | null;

  collections: APIResponseWorkspaceCollectionItem[];

  hiddenCollectionsCount: number;

  /** Requests to move collections in; always 0 for plain members */
  pendingMoveRequestsCount: number;

  /** The signed-in user's role in this workspace */
  role: "owner" | "admin" | "member";

  memberCount: number;
}

interface Workspace {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  type: "personal" | "organization";
  created: string;
}

type Workspaces = Array<Workspace>;

interface APIResponseOrgProfileCollection {
  id: number;
  type: string;

  title: string;
  description: string;
  imageUrl: string;

  /** Latest published version */
  versionName: string;
  publishedOn: string;

  views: number;
}

type APIResponseOrgProfile =
  | {
      id: string;
      slug: string;

      title: string;
      description: string;

      /** "" when none was uploaded */
      imageUrl: string;

      /** Public collections with at least one published version */
      collections: APIResponseOrgProfileCollection[];

      redirect?: undefined;
    }
  | {
      /** The slug requested is a former one; this is the current slug */
      redirect: string;
    };
