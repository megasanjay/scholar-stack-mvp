export const WORKSPACE_SLUG_MIN_LENGTH = 2;
export const WORKSPACE_SLUG_MAX_LENGTH = 39;

// Lowercase letters, digits and single hyphens; no leading or trailing hyphen
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Words that would read as part of the product rather than an org, or that we
// may want for routes later. Keep this list generous: adding to it later
// can't take a slug back from a workspace that already has it.
export const RESERVED_SLUGS = new Set([
  "about",
  "account",
  "admin",
  "api",
  "app",
  "auth",
  "billing",
  "blog",
  "collection",
  "collections",
  "dashboard",
  "discover",
  "docs",
  "explore",
  "feedback",
  "help",
  "inbox",
  "login",
  "logout",
  "new",
  "org",
  "orgs",
  "profile",
  "root",
  "search",
  "security",
  "settings",
  "signup",
  "status",
  "support",
  "system",
  "team",
  "user",
  "users",
  "view",
  "workspace",
  "workspaces",
]);

export const normalizeWorkspaceSlug = (slug: string) =>
  slug.trim().toLowerCase();

/**
 * Check a slug (already normalized) can be assigned to a workspace.
 * @returns An error message, or null if the slug is valid
 */
export const workspaceSlugError = (slug: string): string | null => {
  if (
    slug.length < WORKSPACE_SLUG_MIN_LENGTH ||
    slug.length > WORKSPACE_SLUG_MAX_LENGTH
  ) {
    return `Slug must be ${WORKSPACE_SLUG_MIN_LENGTH}-${WORKSPACE_SLUG_MAX_LENGTH} characters`;
  }

  if (!SLUG_PATTERN.test(slug)) {
    return "Slug may only contain lowercase letters, digits and single hyphens, and cannot start or end with a hyphen";
  }

  if (RESERVED_SLUGS.has(slug)) {
    return `"${slug}" is reserved`;
  }

  return null;
};
