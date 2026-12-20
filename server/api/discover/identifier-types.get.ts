import PREFIX_JSON from "@/assets/json/prefix.json";
import { getProviderUrl } from "@/utils/identifierTypes";

/**
 * Every identifier type that can be chosen, with an example. Only what is shown
 * on /identifiers and the landing page, because prefix.json is too large to send.
 */
const identifierTypes = PREFIX_JSON.filter(
  ({ deprecated, value }) => !deprecated && !isHijackedIdentifierType(value),
).map(({ label, placeholder, resources, type, value }) => {
  // The same provider getProviderUrl picks: the official one, else the first
  const active = resources.filter(({ deprecated }) => !deprecated);
  const provider = active.find(({ official }) => official) ?? active[0];
  const subType = findResourceSubType(type);
  const resourceType = findResourceType(subType?.parentType ?? type);

  return {
    example: placeholder,
    // The record on the provider's own site, or else through identifiers.org
    exampleUrl:
      getProviderUrl(value, placeholder) ?? identifierLink(value, placeholder),
    icon:
      value === "url"
        ? "lucide:link"
        : (resourceType?.icon ?? "lucide:fingerprint"),
    // What the identifiers usually point to. Some, like DOI, can be anything
    kind: subType?.label ?? resourceType?.label ?? "Any kind",
    label,
    // For its color; null when the identifiers can point to anything
    resourceType: resourceType?.value ?? null,
    value,
    websiteUrl:
      safeHttpUrl(
        IDENTIFIER_LINK_OVERRIDES[value]?.homeUrl ?? provider?.resourceHomeUrl,
      ) ?? null,
  };
});

export default defineEventHandler(() => identifierTypes);
