/**
 * Development only: sign in as the ghost account, which has no usable email
 * or password, to review and edit the curated collections that
 * scripts/import-curated-collections.ts writes to its workspace.
 *
 * Production builds answer 404.
 */
export default defineEventHandler(async (event) => {
  if (!import.meta.dev) {
    throw createError({ statusCode: 404, statusMessage: "Not found" });
  }

  const user = await prisma.$transaction(async (tx) => {
    await ensureGhostWorkspace(tx);

    return tx.user.findUniqueOrThrow({ where: { id: GHOST_USER_ID } });
  });

  await createUserSession(event, user);

  return { ok: true };
});
