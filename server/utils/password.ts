import argon2 from "argon2";

/**
 * Password hashing with argon2id.
 *
 * Named `*UserPassword` so they don't clash with nuxt-auth-utils' auto-imported
 * `hashPassword` / `verifyPassword` (scrypt).
 */

const ARGON2_OPTIONS = { type: argon2.argon2id } as const;

// Verified against when the email has no account, so unknown emails take as
// long as wrong passwords
const dummyHash = argon2.hash("dummy-password-for-timing", ARGON2_OPTIONS);

export function hashUserPassword(password: string) {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyUserPassword(
  storedHash: string | null | undefined,
  password: string,
): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!storedHash) {
    await argon2.verify(await dummyHash, password);

    return { needsRehash: false, valid: false };
  }

  try {
    const valid = await argon2.verify(storedHash, password);

    return {
      // Compares the cost parameters and version with argon2's defaults, which
      // ARGON2_OPTIONS leaves as they are; it does not look at the type
      needsRehash: valid && argon2.needsRehash(storedHash),
      valid,
    };
  } catch {
    // Malformed hash
    return { needsRehash: false, valid: false };
  }
}
