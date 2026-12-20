import PREFIX_JSON from "../../app/assets/json/prefix.json";
import { isHijackedIdentifierType } from "./hijackedIdentifierTypes";
import { IDENTIFIER_LINK_OVERRIDES } from "./identifierLinkOverrides";
import { isValidOrcid } from "./orcid";
import { isValidRor } from "./ror";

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
 * the sample match. Samples whose record is gone are replaced when prefix.json is
 * synced: see scripts/lib/identifier-examples.ts.
 * @returns the example, or undefined if the sample cannot be made to match
 */
export const exampleIdentifier = (
  identifierType: string,
): string | undefined => {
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

  const cleaned = cleanIdentifier(identifierType, trimmed);

  if (cleaned !== trimmed && matchesType(identifierType, cleaned)) {
    return `Enter only the ${label}: ${cleaned}`;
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
  { identifierType: "orcid", pattern: /^https?:\/\/orcid\.org\/(.+)$/i },
  { identifierType: "ror", pattern: /^https?:\/\/ror\.org\/(.+)$/i },
  {
    identifierType: "arxiv",
    pattern: /^https?:\/\/arxiv\.org\/(?:abs|pdf)\/(.+?)(?:\.pdf)?$/i,
  },
];

// Bare identifiers distinctive enough to recognise without a type
const DETECTABLE_TYPES = ["orcid", "swh"];

const DOI_PREFIX = /^doi(?:\s*:\s*|\s+)/i;
const DOI_RESOLVER = /^(?:https?:\/\/)?(?:www\.|dx\.)?doi\.org\//i;

const safeDecode = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/**
 * Reduce the usual ways to write a DOI to the bare DOI: doi.org links (with or
 * without https://), a "doi:" prefix, and an encoded slash (10.1038%2Fnbt1156).
 * Safe to run while someone is typing.
 * @returns the bare DOI, or null if the value is not a DOI
 */
const parseDoi = (value: string): string | null => {
  let doi = value.trim().replace(DOI_PREFIX, "");

  if (DOI_RESOLVER.test(doi)) {
    // A "?" or "#" inside a DOI is encoded in a link, so a bare one ends it
    doi = safeDecode(
      doi.replace(DOI_RESOLVER, "").replace(/[?#].*$/, ""),
    ).replace(DOI_PREFIX, "");
  } else if (/^10\.\d+%2f/i.test(doi)) {
    doi = safeDecode(doi);
  }

  return /^10\.\d+\/\S+$/.test(doi) ? doi : null;
};

/** Drop punctuation picked up from the text around a DOI, e.g. "(10.1/a)." */
const trimDoiEnd = (value: string): string => {
  let doi = value;

  for (;;) {
    const unbalanced =
      doi.endsWith(")") && doi.split(")").length > doi.split("(").length;

    if (!unbalanced && !/[.,;:'"\]}>]$/.test(doi)) {
      return doi;
    }

    doi = doi.slice(0, -1);
  }
};

/** Find the DOI inside a publisher URL or a pasted citation. */
const extractDoi = (value: string): string | null => {
  const isUrl = isSafeHttpUrl(value);
  const text = isUrl ? safeDecode(value) : value;
  const doi = text.match(
    isUrl
      ? /(?:^|[^\d.])(10\.\d{4,9}\/[^\s?#&]+)/
      : /(?:^|[^\d.])(10\.\d{4,9}\/\S+)/,
  )?.[1];

  if (!doi) {
    return null;
  }

  if (!isUrl) {
    return doi;
  }

  return (
    doi
      // Page views that publishers add after the DOI
      .replace(/\/(?:full|fulltext|abstract|summary|meta|e?pdf|html?)\/?$/i, "")
      .replace(/(?:\.full)?(?:\.pdf|\.html?)$|\.(?:full|abstract)$/i, "")
      // bioRxiv and medRxiv add the version, Oxford Academic an article number
      .replace(/^(10\.(?:1101|64898)\/[\d.]+)v\d+$/, "$1")
      .replace(/^(10\.1093\/[^/]+\/[^/]+)\/\d+$/, "$1")
  );
};

/**
 * Tidy a finished (pasted or submitted) identifier of a known type. For a DOI
 * this also looks inside publisher URLs and citations. Not for use on every
 * keystroke: it removes trailing punctuation that may still be typed past.
 * @returns the bare identifier, or the trimmed value if there is nothing to fix
 */
export const cleanIdentifier = (
  identifierType: string,
  value: string,
): string => {
  const trimmed = value.trim();

  if (trimmed.length > MAX_IDENTIFIER_LENGTH) {
    return trimmed;
  }

  if (identifierType === "doi") {
    const unwrapped = trimmed.replace(/^[<("'[{]+/, "");
    const doi = parseDoi(unwrapped) ?? extractDoi(unwrapped);

    return doi ? trimDoiEnd(doi) : trimmed;
  }

  const detected = detectIdentifier(trimmed);

  return detected?.identifierType === identifierType
    ? detected.identifier
    : trimmed;
};

/**
 * Guess the type of a pasted identifier. Resolver URLs (https://doi.org/…)
 * and "doi:" prefixes are reduced to the bare identifier; any other http(s) URL is a `url`.
 * @returns the identifier type and normalised identifier, or null if unsure
 */
export const detectIdentifier = (
  value: string,
): { identifier: string; identifierType: string } | null => {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > MAX_IDENTIFIER_LENGTH) {
    return null;
  }

  const doi = parseDoi(trimmed);

  if (doi) {
    return { identifier: doi, identifierType: "doi" };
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
    // scikit_learn and Scikit.Learn are the same package as scikit-learn
    case "pypi":
      return identifier
        .trim()
        .toLowerCase()
        .replace(/[-_.]+/g, "-");
    default:
      return identifier.trim();
  }
};

/**
 * The bare ORCID iD of a person or ROR ID of an organization, from an ID or a
 * pasted orcid.org or ror.org link. Stricter than validateIdentifier: the check
 * digits must be right too, which catches most typing mistakes.
 * @returns null when the value is not a valid ID of that type
 */
export const normalizeNameIdentifier = (
  identifierType: "orcid" | "ror",
  value: string,
): string | null => {
  const bare = value
    .trim()
    .replace(
      identifierType === "orcid"
        ? /^(?:https?:\/\/)?(?:www\.)?orcid\.org\//i
        : /^(?:https?:\/\/)?(?:www\.)?ror\.org\//i,
      "",
    )
    .replace(/\/$/, "");

  const identifier =
    identifierType === "orcid" ? bare.toUpperCase() : bare.toLowerCase();

  const isValid =
    identifierType === "orcid"
      ? isValidOrcid(identifier)
      : isValidRor(identifier);

  return isValid ? identifier : null;
};

/** The identifier that names what a collection is about, by collection type */
export const SUBJECT_IDENTIFIER_TYPES: Record<string, "orcid" | "ror"> = {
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

  if (!identifierType || !value.trim()) {
    return null;
  }

  const identifier = normalizeNameIdentifier(identifierType, value);

  return identifier ? { identifier, identifierType } : false;
};

// Types whose own resolver is better known than identifiers.org
const RESOLVERS: Record<string, string> = {
  doi: "https://doi.org/",
  orcid: "https://orcid.org/",
  ror: "https://ror.org/",
};

/**
 * Put an identifier into a provider's URL pattern. The patterns already spell
 * out an embedded prefix (…chebiId=CHEBI:{$id}), so {$id} takes the identifier
 * without it.
 */
export const fillUrlPattern = (
  urlPattern: string,
  identifierType: string,
  identifier: string,
): string => {
  const prefix = `${identifierType}:`;
  const localId = identifier.toLowerCase().startsWith(prefix.toLowerCase())
    ? identifier.slice(prefix.length)
    : identifier;

  // A function, so "$" in an identifier is not read as a replacement pattern
  return urlPattern.replace("{$id}", () => localId);
};

/**
 * A resolvable web address for an identifier, safe to use as a URI in exported
 * metadata: characters like spaces and "#" in a DOI are encoded. Every link to an
 * identifier should come from here, so that overrides and hijacked types apply.
 * @returns undefined for a `url` that isn't http(s), or a type whose site was
 * hijacked
 */
export const identifierLink = (
  identifierType: string,
  identifier: string,
): string | undefined => {
  if (identifierType === "url") {
    return isSafeHttpUrl(identifier) ? new URL(identifier).href : undefined;
  }

  if (isHijackedIdentifierType(identifierType)) {
    return undefined;
  }

  const encoded = encodeURI(
    identifierType === "doi" ? normalizeDoi(identifier) : identifier.trim(),
  )
    .replace(/#/g, "%23")
    .replace(/\?/g, "%3F");

  const override = IDENTIFIER_LINK_OVERRIDES[identifierType];

  if (override) {
    return fillUrlPattern(override.urlPattern, identifierType, encoded);
  }

  return `${RESOLVERS[identifierType] ?? `https://identifiers.org/${identifierType}/`}${encoded}`;
};
