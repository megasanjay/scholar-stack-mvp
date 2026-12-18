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

const matchesType = (identifierType: string, identifier: string) =>
  identifierType === "url"
    ? isSafeHttpUrl(identifier)
    : (getPattern(identifierType)?.test(identifier) ?? false);

const typeLabel = (identifierType: string) =>
  PREFIX_JSON.find((p) => p.value === identifierType)?.label ?? identifierType;

/**
 * A valid example identifier for a type, from the registry's sample ID.
 * For types whose identifiers carry their prefix (pattern ^CHEBI:\\d+$) the
 * registry lists the sample without it (36927), so put it back when that makes
 * the sample match. prefix.json itself stays exactly as identifiers.org has it.
 * @returns the example, or undefined if the sample cannot be made to match
 */
const exampleIdentifier = (identifierType: string): string | undefined => {
  const prefix = PREFIX_JSON.find((p) => p.value === identifierType);

  if (!prefix) {
    return undefined;
  }

  const { pattern, placeholder } = prefix;

  if (matchesType(identifierType, placeholder)) {
    return placeholder;
  }

  // The prefix as the pattern spells it, e.g. "VariO" in ^VariO:\\d+$
  const patternPrefix = /^\^\(?([\w.]+):/.exec(pattern)?.[1];

  return [patternPrefix, identifierType, identifierType.toUpperCase()]
    .filter((p) => p !== undefined)
    .map((p) => `${p}:${placeholder}`)
    .find((candidate) => matchesType(identifierType, candidate));
};

/**
 * Explain why an identifier does not match its type, and how to fix it when
 * the mistake is a common one (a pasted link, a wrong type, stray spaces,
 * capitalisation, a missing or extra prefix).
 */
const formatError = (identifierType: string, identifier: string): string => {
  const label = typeLabel(identifierType);
  const trimmed = identifier.trim();

  if (trimmed !== identifier && matchesType(identifierType, trimmed)) {
    return "Remove the spaces before or after the identifier";
  }

  const detected = detectIdentifier(trimmed);

  if (detected?.identifierType === identifierType) {
    return `Enter only the ${label}, not the link: ${detected.identifier}`;
  }

  if (detected && detected.identifierType !== "url") {
    const detectedLabel = typeLabel(detected.identifierType);

    return `This matches the ${detectedLabel} format, not ${label}. Change the type to ${detectedLabel}`;
  }

  for (const variant of [trimmed.toUpperCase(), trimmed.toLowerCase()]) {
    if (variant !== trimmed && matchesType(identifierType, variant)) {
      return `Check the capitalisation: ${variant}`;
    }
  }

  const example = exampleIdentifier(identifierType);

  // Types like ChEBI expect the prefix as part of the identifier (CHEBI:36927)
  const examplePrefix = example?.match(/^([\w.]+):/)?.[1];

  if (examplePrefix) {
    const withPrefix = `${examplePrefix}:${trimmed}`;

    if (matchesType(identifierType, withPrefix)) {
      return `Add the "${examplePrefix}:" prefix: ${withPrefix}`;
    }
  }

  const typePrefix = `${identifierType}:`;

  if (trimmed.toLowerCase().startsWith(typePrefix)) {
    const withoutPrefix = trimmed.slice(typePrefix.length);

    if (matchesType(identifierType, withoutPrefix)) {
      return `Leave out the "${trimmed.slice(0, typePrefix.length)}" prefix: ${withoutPrefix}`;
    }
  }

  const problem =
    detected?.identifierType === "url"
      ? `Enter the ${label} itself, not a web address, or change the type to URL`
      : `This is not a valid ${label}`;

  return example ? `${problem}. Example: ${example}` : problem;
};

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

  if (!getPattern(identifierType)) {
    return "Unknown identifier type";
  }

  return matchesType(identifierType, identifier)
    ? null
    : formatError(identifierType, identifier);
};

// Resolver URLs people commonly paste instead of the bare identifier
const RESOLVER_URLS: { identifierType: string; pattern: RegExp }[] = [
  { identifierType: "doi", pattern: /^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i },
  { identifierType: "orcid", pattern: /^https?:\/\/orcid\.org\/(.+)$/i },
  { identifierType: "ror", pattern: /^https?:\/\/ror\.org\/(.+)$/i },
  {
    identifierType: "arxiv",
    pattern: /^https?:\/\/arxiv\.org\/(?:abs|pdf)\/(.+?)(?:\.pdf)?$/i,
  },
];

// Bare identifiers distinctive enough to recognise without a type
const DETECTABLE_TYPES = ["doi", "orcid", "swh"];

/**
 * Guess the type of a pasted identifier. Resolver URLs (https://doi.org/…)
 * are reduced to the bare identifier; any other http(s) URL is a `url`.
 * @returns the identifier type and normalised identifier, or null if unsure
 */
export const detectIdentifier = (
  value: string,
): { identifier: string; identifierType: string } | null => {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > MAX_IDENTIFIER_LENGTH) {
    return null;
  }

  for (const { identifierType, pattern } of RESOLVER_URLS) {
    const identifier = trimmed.match(pattern)?.[1];

    if (identifier && matchesType(identifierType, identifier)) {
      return { identifier, identifierType };
    }
  }

  for (const identifierType of DETECTABLE_TYPES) {
    if (getPattern(identifierType)?.test(trimmed)) {
      return { identifier: trimmed, identifierType };
    }
  }

  if (isSafeHttpUrl(trimmed)) {
    return { identifier: trimmed, identifierType: "url" };
  }

  return null;
};

/**
 * The form of a DOI to compare and look up by: bare and lowercase, since DOIs
 * are case-insensitive and the registry pattern also accepts a "doi:" prefix.
 */
export const normalizeDoi = (doi: string): string =>
  doi.trim().toLowerCase().replace(/^doi:/, "");

/**
 * One spelling per identifier, so every resource using it finds the same
 * IdentifierMetadata row. Both the scrapers and the app rely on this: add a case
 * for types that can be written in more than one way.
 */
export const normalizeIdentifier = (
  identifierType: string,
  identifier: string,
): string => {
  switch (identifierType) {
    case "doi":
      return normalizeDoi(identifier);
    // Repository paths are case-insensitive
    case "github":
    case "gitlab":
      return identifier.trim().toLowerCase();
    default:
      return identifier.trim();
  }
};

/** The identifier that names what a collection is about, by collection type */
export const SUBJECT_IDENTIFIER_TYPES: Record<string, string> = {
  organization: "ror",
  person: "orcid",
};

/**
 * Normalise a collection's subject identifier (an ORCID for a person, a ROR ID
 * for an organization). A pasted resolver link is reduced to the bare ID.
 * @returns null when there is nothing to store (empty, or a type without a
 * subject identifier), false when the value is not valid for the type
 */
export const normalizeSubjectIdentifier = (
  collectionType: string,
  value: string,
): { identifier: string; identifierType: string } | null | false => {
  const identifierType = SUBJECT_IDENTIFIER_TYPES[collectionType];
  const trimmed = value.trim();

  if (!identifierType || !trimmed) {
    return null;
  }

  const detected = detectIdentifier(trimmed);

  const identifier =
    detected?.identifierType === identifierType ? detected.identifier : trimmed;

  return validateIdentifier(identifierType, identifier) === null
    ? { identifier, identifierType }
    : false;
};
