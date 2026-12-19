/**
 * Avatar image for a person (user, team member), seeded so the same person
 * always gets the same picture, unless they uploaded one.
 */
export const personAvatarUrl = (
  seed: string | number | undefined | null,
  imageUrl?: string | null,
) =>
  imageUrl ||
  `https://api.dicebear.com/11.x/thumbs/svg?seed=${encodeURIComponent(String(seed ?? ""))}&animation=true`;

/**
 * Avatar image for a workspace, collection or resource, seeded by its id,
 * unless one was uploaded.
 */
export const entityAvatarUrl = (
  seed: string | number | undefined | null,
  imageUrl?: string | null,
) =>
  imageUrl ||
  `https://api.dicebear.com/11.x/squircles/svg?seed=${encodeURIComponent(String(seed ?? ""))}&animation=true`;

/**
 * Adds a cache-busting `t` param to an uploaded image URL so a replaced
 * thumbnail shows up straight away. Generated (dicebear) images never change,
 * so they are returned as is.
 */
export const withCacheBuster = (
  url: string | undefined | null,
  version: string | number | Date | undefined | null,
) => {
  if (!url || url.includes("dicebear") || !version) return url ?? "";

  const t = encodeURIComponent(String(version));

  return `${url}${url.includes("?") ? "&" : "?"}t=${t}`;
};

/** Whether an image was uploaded, rather than missing or generated */
export const isUploadedImage = (url: string | undefined | null) =>
  !!url && !url.includes("dicebear");
