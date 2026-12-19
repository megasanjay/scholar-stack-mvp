// Crockford base32: no i, l, o or u
const ROR_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

/** A bare ROR ID, e.g. 03yrm5c26 */
export const ROR_PATTERN = /^0[a-hj-km-np-tv-z\d]{6}\d{2}$/;

/**
 * True for a bare ROR ID whose last two digits, its checksum, are right
 * (ISO 7064 mod 97-10).
 */
export function isValidRor(value: string): boolean {
  if (!ROR_PATTERN.test(value)) return false;

  let body = 0;

  for (const char of value.slice(0, 7)) {
    body = body * 32 + ROR_ALPHABET.indexOf(char);
  }

  return 98 - ((body * 100) % 97) === Number(value.slice(7));
}

export const rorUrl = (ror: string) => `https://ror.org/${ror}`;
