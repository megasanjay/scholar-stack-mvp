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

  const tooLarge = () =>
    createError({
      statusCode: 413,
      statusMessage: `Images can be up to ${MAX_IMAGE_UPLOAD_BYTES / 1024 / 1024} MB`,
    });

  // Refuse early when the stated length is too large. It's missing when the
  // body is sent in chunks, so the size is also checked while reading
  if (
    Number(getRequestHeader(event, "content-length")) > MAX_IMAGE_UPLOAD_BYTES
  ) {
    throw tooLarge();
  }

  const body = await readBodyUpTo(event, MAX_IMAGE_UPLOAD_BYTES);

  if (!body) {
    throw tooLarge();
  }

  if (!body.length) {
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
