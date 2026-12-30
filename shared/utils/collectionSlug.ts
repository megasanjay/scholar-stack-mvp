import { RESERVED_SLUGS } from "./workspaceSlug";

export const COLLECTION_SLUG_MIN_LENGTH = 3;
export const COLLECTION_SLUG_MAX_LENGTH = 60;

// Lowercase letters, digits and single hyphens; no leading or trailing hyphen
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const normalizeCollectionSlug = (slug: string) =>
  slug.trim().toLowerCase();

/**
 * Check that a custom address (already normalized) can be given to a collection.
 * @returns An error message, or null if the address is valid
 */
export const collectionSlugError = (slug: string): string | null => {
  if (
    slug.length < COLLECTION_SLUG_MIN_LENGTH ||
    slug.length > COLLECTION_SLUG_MAX_LENGTH
  ) {
    return `Use ${COLLECTION_SLUG_MIN_LENGTH} to ${COLLECTION_SLUG_MAX_LENGTH} characters`;
  }

  if (!SLUG_PATTERN.test(slug)) {
    return "Use only lowercase letters, numbers and single hyphens, with no hyphen at the start or end";
  }

  // c2 and v6 are permanent identifiers (dev/mermaid/19-public-identifiers.md).
  // Anything that starts like one is refused too, so it can't be mistaken for one
  if (/^[cv]\d/.test(slug)) {
    return "An address can't start with c or v and a number";
  }

  if (RESERVED_SLUGS.has(slug)) {
    return `"${slug}" is reserved`;
  }

  return null;
};
