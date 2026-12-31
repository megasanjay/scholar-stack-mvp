import type { H3Event } from "h3";

/**
 * Read the request's body, or return null if it's larger than `maxBytes`.
 *
 * Counts the bytes as they arrive, so a body sent in chunks, without a stated
 * length, can't fill the memory.
 */
export default function readBodyUpTo(
  event: H3Event,
  maxBytes: number,
): Promise<Buffer | null> {
  const { req } = event.node;

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;

    const onData = (chunk: Buffer) => {
      size += chunk.length;

      if (size > maxBytes) {
        // Let the rest arrive without keeping it. Closing the connection
        // instead could lose the response
        req.off("data", onData);
        req.resume();
        resolve(null);

        return;
      }

      chunks.push(chunk);
    };

    req.on("data", onData);
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
