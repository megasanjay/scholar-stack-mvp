import { nanoid } from "nanoid";

const REQUEST_TIMEOUT_MS = 30 * 1000;

/**
 * Where uploaded images are kept: a Bunny storage zone, written to through its
 * storage API and read by everyone through the CDN in front of it.
 */
const bunnyConfig = () => {
  const accessKey = process.env.BUNNY_STORAGE_ACCESS_KEY;
  const zone = process.env.BUNNY_STORAGE_BUCKET_NAME;
  const cdnUrl = process.env.BUNNY_CDN_URL?.replace(/\/+$/, "");
  const endpoint = (
    process.env.BUNNY_STORAGE_ENDPOINT || "https://la.storage.bunnycdn.com"
  ).replace(/\/+$/, "");

  if (!accessKey || !zone || !cdnUrl) return null;

  return { accessKey, cdnUrl, storageUrl: `${endpoint}/${zone}` };
};

/**
 * Store a WebP image and return its public URL. Every upload gets a new name,
 * so a replaced image is never served from a cache.
 */
export const storeImage = async (
  folder: "collections" | "users" | "workspaces",
  image: Buffer,
) => {
  const config = bunnyConfig();

  if (!config) {
    throw createError({
      statusCode: 503,
      statusMessage: "Image uploads aren't set up on this server",
    });
  }

  const path = `${folder}/${nanoid()}.webp`;

  try {
    const response = await fetch(`${config.storageUrl}/${path}`, {
      body: new Uint8Array(image),
      headers: {
        AccessKey: config.accessKey,
        "Content-Type": "application/octet-stream",
      },
      method: "PUT",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Bunny storage answered ${response.status}`);
    }
  } catch (error) {
    console.error("Couldn't store an image", error);

    throw createError({
      statusCode: 502,
      statusMessage: "We couldn't store your image. Please try again later.",
    });
  }

  return `${config.cdnUrl}/${path}`;
};

/**
 * Delete an image that is no longer used. Generated avatars, and anything else
 * that isn't in our storage, are left alone.
 *
 * Never throws: by now the change that dropped the image has been saved, and a
 * leftover file is no reason to fail it.
 */
export const deleteStoredImage = async (url: string | null | undefined) => {
  const config = bunnyConfig();

  if (!url || !config || !url.startsWith(`${config.cdnUrl}/`)) return;

  const path = url.slice(config.cdnUrl.length + 1);

  try {
    const response = await fetch(`${config.storageUrl}/${path}`, {
      headers: { AccessKey: config.accessKey },
      method: "DELETE",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok && response.status !== 404) {
      throw new Error(`Bunny storage answered ${response.status}`);
    }
  } catch (error) {
    console.error(`Couldn't delete the stored image ${path}`, error);
  }
};
