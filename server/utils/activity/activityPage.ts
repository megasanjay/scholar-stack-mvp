import type { H3Event } from "h3";
import { z } from "zod";

const PAGE_SIZE = 50;

const querySchema = z.object({ cursor: z.string().min(1).max(50).optional() });

/**
 * A page of a collection's or a workspace's activity, newest first. The
 * request's `cursor` is the id of the last entry already loaded.
 *
 * Does not check permissions.
 */
export default async function activityPage(
  event: H3Event,
  where: { collectionId: number } | { workspaceId: string },
) {
  const query = querySchema.safeParse(getQuery(event));

  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: "Invalid cursor" });
  }

  const { cursor } = query.data;

  const person = {
    select: { id: true, familyName: true, givenName: true, imageUrl: true },
  };

  const activity = await prisma.activity.findMany({
    orderBy: [{ created: "desc" }, { id: "desc" }],
    select: {
      id: true,
      action: true,
      agentName: true,
      created: true,
      subject: person,
      summary: true,
      user: person,
    },
    // One more than a page, to know whether there is another
    take: PAGE_SIZE + 1,
    where,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const entries = activity
    .slice(0, PAGE_SIZE)
    .map(({ subject, user, ...entry }) => ({
      ...entry,
      subjectName: activityPersonName(subject),
      user: user && {
        id: user.id,
        name: activityPersonName(user) ?? DELETED_USER_NAME,
        imageUrl: user.imageUrl,
      },
    }));

  return {
    entries,
    nextCursor:
      activity.length > PAGE_SIZE ? (entries.at(-1)?.id ?? null) : null,
  };
}
