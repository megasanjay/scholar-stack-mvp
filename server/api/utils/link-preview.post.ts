import { z } from "zod";

const bodySchema = z
  .object({ identifier: z.string().min(1), identifierType: z.string().min(1) })
  .strict();

/** Look up the title and description of one link, to fill in a new resource */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  // Enough for a few full lists. Each one makes the server visit a website
  rateLimit(event, {
    key: `link-preview:${user.id}`,
    limit: MAX_BULK_RESOURCES * 6,
    windowMs: 10 * 60 * 1000,
  });

  const { identifier, identifierType } = await parseBody(event, bodySchema);

  requireValidIdentifier(identifierType, identifier);

  return linkPreview(identifierType, identifier);
});
