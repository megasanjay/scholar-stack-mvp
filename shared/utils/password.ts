import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 12;

// Caps the work an attacker can force on the hashing step with huge inputs
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Rules a new password must meet. Shared by the signup form (live checklist)
 * and the signup API (enforcement), so the two never drift apart.
 */
export const PASSWORD_RULES = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (password: string) => password.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "lowercase",
    label: "A lowercase letter",
    test: (password: string) => /\p{Ll}/u.test(password),
  },
  {
    id: "uppercase",
    label: "An uppercase letter",
    test: (password: string) => /\p{Lu}/u.test(password),
  },
  {
    id: "number",
    label: "A number",
    test: (password: string) => /\p{N}/u.test(password),
  },
  {
    id: "symbol",
    label: "A symbol (e.g. ! @ # $ %)",
    test: (password: string) => /[^\p{L}\p{N}\s]/u.test(password),
  },
] as const;

export const newPasswordSchema = z
  .string()
  .max(PASSWORD_MAX_LENGTH, `Must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .superRefine((password, ctx) => {
    for (const rule of PASSWORD_RULES) {
      if (!rule.test(password)) {
        ctx.addIssue({
          code: "custom",
          message: `Password needs: ${rule.label.toLowerCase()}`,
        });

        return;
      }
    }
  });

/**
 * True when the password contains the user's name or the part of their email
 * before the @ (ignoring case). Parts shorter than 3 characters are skipped so
 * short names don't reject reasonable passwords.
 */
export function passwordContainsPersonalInfo(
  password: string,
  info: { emailAddress?: string; familyName?: string; givenName?: string },
): boolean {
  const lowered = password.toLowerCase();

  const parts = [
    info.emailAddress?.split("@")[0],
    info.givenName,
    info.familyName,
  ]
    .map((part) => part?.trim().toLowerCase())
    .filter((part): part is string => !!part && part.length >= 3);

  return parts.some((part) => lowered.includes(part));
}
