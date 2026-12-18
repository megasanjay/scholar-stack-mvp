export {};

declare global {
  type SkeletonVariant =
    | "collection"
    | "columns"
    | "form"
    | "inbox"
    | "list"
    | "resources"
    | "settings"
    | "team"
    | "workspace"
    | "workspaces";
}

declare module "#app" {
  interface PageMeta {
    /** Placeholder SkeletonBoundary shows while this page loads its data */
    skeleton?: SkeletonVariant;
  }
}
