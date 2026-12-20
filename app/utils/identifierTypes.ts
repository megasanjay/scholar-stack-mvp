import PREFIX_JSON from "@/assets/json/prefix.json";

export type IdentifierType = (typeof PREFIX_JSON)[number];

const byValue = new Map(PREFIX_JSON.map((p) => [p.value, p]));

export const findIdentifierType = (
  value?: string | null,
): IdentifierType | undefined => (value ? byValue.get(value) : undefined);

export const getIdentifierTypeLabel = (value?: string | null) =>
  findIdentifierType(value)?.label ?? value ?? "Unknown";

export const isIdentifierTypeDeprecated = (value?: string | null) =>
  findIdentifierType(value)?.deprecated ?? false;

/**
 * The kind of resource an identifier type usually points to.
 * @returns undefined for types too general to tell, like DOI or URL
 */
export const getSuggestedResourceType = (value?: string | null) => {
  const suggested = findIdentifierType(value)?.type;

  if (!suggested) {
    return undefined;
  }

  const subType = findResourceSubType(suggested);

  return subType
    ? { resourceSubType: subType.value, resourceType: subType.parentType }
    : { resourceSubType: undefined, resourceType: suggested };
};

// URL is the most common type, so it leads the list; then active, then deprecated
const sortRank = (p: IdentifierType) =>
  p.value === "url" ? 0 : p.deprecated ? 2 : 1;

/**
 * Options for the identifier type pickers. Deprecated types stay selectable
 * so older records can still be edited, but they sort after the active ones.
 * Array#sort is stable, so each group keeps the file's label order.
 * Hijacked types are only for showing the type of a record that has one.
 */
export const identifierTypeOptions = PREFIX_JSON.toSorted(
  (a, b) => sortRank(a) - sortRank(b),
).map((p) => ({
  deprecated: p.deprecated,
  hijacked: isHijackedIdentifierType(p.value),
  label: p.label,
  placeholder: p.placeholder,
  type: "item" as const,
  value: p.value,
}));

/**
 * The provider page identifiers.org is expected to redirect this identifier
 * to: the official resource if there is one, else the first one that is not
 * deprecated. For showing and copying; links still go through identifiers.org.
 * @returns the provider URL, or undefined if the type has no usable resource or
 * its site was hijacked
 */
export const getProviderUrl = (
  identifierType?: string | null,
  identifier?: string | null,
) => {
  if (
    !identifierType ||
    !identifier ||
    isHijackedIdentifierType(identifierType)
  ) {
    return undefined;
  }

  const resources =
    findIdentifierType(identifierType)?.resources.filter(
      (r) => !r.deprecated,
    ) ?? [];
  const resource = resources.find((r) => r.official) ?? resources[0];

  if (!resource) {
    return undefined;
  }

  // urlPatterns already spell out an embedded prefix (…chebiId=CHEBI:{$id}),
  // so {$id} takes the identifier without it
  const prefix = `${identifierType}:`;
  const localId = identifier.toLowerCase().startsWith(prefix.toLowerCase())
    ? identifier.slice(prefix.length)
    : identifier;

  return safeHttpUrl(resource.urlPattern.replace("{$id}", localId));
};
