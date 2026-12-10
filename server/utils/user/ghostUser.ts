import type { Prisma } from "#shared/generated/client";

/**
 * The ghost account owns workspaces whose people have all deleted their
 * accounts, so published collections (which may carry DOIs) keep an owner.
 *
 * Nobody can sign in as it or add it anywhere: its email address and password
 * can't pass the login, signup or invite validation.
 */
export const GHOST_USER_ID = "ghost";

/**
 * Create the ghost account if it doesn't exist yet
 * @param tx - The transaction client to create it in
 */
export const ensureGhostUser = (tx: Prisma.TransactionClient) =>
  tx.user.upsert({
    create: {
      id: GHOST_USER_ID,
      // Not a valid email, so emailSchema rejects it everywhere
      emailAddress: "ghost",
      familyName: "",
      givenName: "Ghost",
      // Not an argon2 hash, so no password can ever match
      password: "!",
    },
    update: {},
    where: { id: GHOST_USER_ID },
  });

/**
 * The organization workspace the ghost account hosts curated collections in:
 * real research outputs registered by scripts/import-curated-collections.ts
 * rather than by their authors. A fixed ID so scripts can find it.
 */
export const GHOST_WORKSPACE_ID = "ghost-curated";

/**
 * Create the ghost account and its curated workspace if they don't exist yet
 * @param tx - The transaction client to create them in
 */
export const ensureGhostWorkspace = async (tx: Prisma.TransactionClient) => {
  await ensureGhostUser(tx);

  return tx.workspace.upsert({
    create: {
      id: GHOST_WORKSPACE_ID,
      title: "Curated Collections",
      description:
        "Published research outputs gathered and linked by the SciConnect team",
      type: "organization",
      WorkspaceMember: {
        create: { role: "owner", userId: GHOST_USER_ID },
      },
    },
    update: {},
    where: { id: GHOST_WORKSPACE_ID },
  });
};
