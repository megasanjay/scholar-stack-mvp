import { z } from "zod";

/** The `updated` an item had when the sender last read it */
export const lastReadSchema = z.iso.datetime().optional();

/**
 * Throw a 409 if an item changed after the sender read it, so that replacing
 * its fields can't undo someone else's edit. Agents must say what they read;
 * for people it is optional.
 *
 * Call it after lockDraftVersion, with the item read in the same transaction.
 */
export const requireLastRead = (
  agent: unknown,
  lastRead: string | undefined,
  updated: Date,
) => {
  if (!lastRead) {
    if (!agent) return;

    throw createError({
      message:
        "updated: Required. Send the `updated` value from when you last read this",
      statusCode: 400,
    });
  }

  if (new Date(lastRead).getTime() !== updated.getTime()) {
    throw createError({
      data: { updated },
      message: "This was changed after you read it. Read it again first.",
      statusCode: 409,
    });
  }
};
