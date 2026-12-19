import type { H3Event } from "h3";
import sharp from "sharp";

const IMAGE_SIZE = 512;

// Small files can unpack to huge images, so the dimensions are limited too
const MAX_INPUT_PIXELS = 50_000_000;

const ALLOWED_FORMATS = ["jpeg", "png", "webp"];

/**
 * Read the image sent as the request's body and turn it into a square WebP.
 *
 * The file is always decoded and encoded again, never stored as sent: that
 * proves it is an image, and drops its metadata, such as where a photo was
 * taken.
 *
 * Check permissions first, so only people who may change the image can make the
 * server do this work.
 */
export default async function readImageUpload(event: H3Event) {
  const { user } = await requireUserSession(event);

  rateLimit(event, {
    key: `image-upload:${user.id}`,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });

  // Checked before reading, as the body is held in memory. Node doesn't read
  // past the stated length
  const length = Number(getRequestHeader(event, "content-length"));

  if (!length) {
    throw createError({ statusCode: 400, statusMessage: "No image was sent" });
  }

  if (length > MAX_IMAGE_UPLOAD_BYTES) {
    throw createError({
      statusCode: 413,
      statusMessage: `Images can be up to ${MAX_IMAGE_UPLOAD_BYTES / 1024 / 1024} MB`,
    });
  }

  const body = await readRawBody(event, false);

  if (!body?.length) {
    throw createError({ statusCode: 400, statusMessage: "No image was sent" });
  }

  try {
    const image = sharp(body, { limitInputPixels: MAX_INPUT_PIXELS });
    const { format } = await image.metadata();

    if (!ALLOWED_FORMATS.includes(format)) {
      throw new Error(`Unsupported image format: ${format}`);
    }

    return await image
      .autoOrient()
      .resize(IMAGE_SIZE, IMAGE_SIZE, { fit: "cover" })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw createError({
      statusCode: 400,
      statusMessage: "That file isn't a JPEG, PNG or WebP image we can read",
    });
  }
}
