import { z } from "zod";

const PAGE_SIZE = 50;

const querySchema = z.object({
  cursor: z
    .string()
    .max(100)
    .transform((value) => {
      const [created = "", id = ""] = value.split("_");

      return { id, created };
    })
    .pipe(z.object({ id: z.string().min(1), created: z.iso.datetime() }))
    .optional(),
  read: z.enum(["true", "false"]).default("false"),
});

/**
 * A page of the user's read or unread notifications, newest first, and how
 * many are unread in total.
 */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  const query = querySchema.safeParse(getQuery(event));

  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: "Invalid query" });
  }

  const { cursor, read } = query.data;

  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      orderBy: [{ created: "desc" }, { id: "desc" }],
      // One more than a page, to know whether there is another
      take: PAGE_SIZE + 1,
      where: {
        read: read === "true",
        userId: user.id,
        // By position, not Prisma's cursor: the last notification loaded may
        // have been deleted or changed lists since
        ...(cursor && {
          OR: [
            { created: { lt: cursor.created } },
            { id: { lt: cursor.id }, created: cursor.created },
          ],
        }),
      },
    }),
    prisma.notification.count({ where: { read: false, userId: user.id } }),
  ]);

  const notifications = rows.slice(0, PAGE_SIZE);
  const last = notifications.at(-1);

  return {
    nextCursor:
      rows.length > PAGE_SIZE && last
        ? `${last.created.toISOString()}_${last.id}`
        : null,
    notifications,
    unreadCount,
  };
});
