import type { H3Event } from "h3";
import type { z } from "zod";

const MESSAGE = "The provided parameters are invalid";

/** Issues listed in the message. `data.issues` has the same ones */
const MAX_ISSUES = 10;

/**
 * Read and check a request's body. Throws a 400 that says which fields are
 * wrong and why, so that an agent can fix its request.
 */
export default async function parseBody<T extends z.ZodType>(
  event: H3Event,
  schema: T,
): Promise<z.infer<T>> {
  const body = await readBody(event);

  if (!body) {
    throw createError({
      message: "Missing required fields",
      statusCode: 400,
    });
  }

  const parsedBody = schema.safeParse(body);

  if (parsedBody.success) {
    return parsedBody.data;
  }

  const issues = parsedBody.error.issues
    .slice(0, MAX_ISSUES)
    .map(({ message, path }) => ({ message, path: path.join(".") }));

  const details = issues
    .map(({ message, path }) => (path ? `${path}: ${message}` : message))
    .join("; ");

  throw createError({
    data: { issues },
    message: `${MESSAGE}. ${details}`,
    statusCode: 400,
    statusMessage: MESSAGE,
  });
}
