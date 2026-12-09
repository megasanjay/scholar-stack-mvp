import PREFIX_JSON from "../../app/assets/json/prefix.json";

// Long enough for real URLs, short enough to keep the PREFIX_JSON regexes cheap
export const MAX_IDENTIFIER_LENGTH = 2048;

const patternCache = new Map<string, RegExp>();

const getPattern = (identifierType: string): RegExp | undefined => {
  const cached = patternCache.get(identifierType);

  if (cached) {
    return cached;
  }

  const prefix = PREFIX_JSON.find((p) => p.value === identifierType);

  if (!prefix) {
    return undefined;
  }

  const pattern = new RegExp(prefix.pattern);

  patternCache.set(identifierType, pattern);

  return pattern;
};

/**
 * True only for an absolute http: or https: URL.
 * `new URL` parses the value the same way a browser parses an href, so
 * tricks like leading spaces or tabs inside "java\tscript:" are caught too.
 */
export const isSafeHttpUrl = (value: unknown): value is string => {
  if (typeof value !== "string") {
    return false;
  }

  try {
    const { protocol } = new URL(value);

    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * Returns the value if it is safe to use as an external link, otherwise undefined.
 * Use it wherever a user-supplied URL is bound to an href or passed to navigateTo.
 */
export const safeHttpUrl = (value: unknown): string | undefined =>
  isSafeHttpUrl(value) ? value : undefined;

/**
 * Validate an identifier (or external relation target) against its type.
 * `url` values must be http(s) URLs; every other type must be listed in
 * PREFIX_JSON and match its pattern.
 * @returns an error message, or null if the identifier is valid
 */
export const validateIdentifier = (
  identifierType: string,
  identifier: string,
): string | null => {
  if (identifier.length > MAX_IDENTIFIER_LENGTH) {
    return `Identifier must be at most ${MAX_IDENTIFIER_LENGTH} characters`;
  }

  if (identifierType === "url") {
    return isSafeHttpUrl(identifier)
      ? null
      : "URL must be a full http:// or https:// address";
  }

  const pattern = getPattern(identifierType);

  if (!pattern) {
    return "Unknown identifier type";
  }

  if (!pattern.test(identifier)) {
    return "Identifier is not in the correct format";
  }

  return null;
};
