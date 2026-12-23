import { z } from "zod";

// Creators saved before ROR became the only organization ID can have an ISNI
const ISNI_PATTERN = /^\d{4} ?\d{4} ?\d{4} ?\d{3}[\dX]$/i;

const field = z.string().max(MAX_CREATOR_FIELD_LENGTH);

/** The stored form of a creator's identifier, or why it can't be stored */
const checkIdentifier = (
  type: string,
  identifier: string,
): { error: string } | { identifier: string } => {
  if (!type && !identifier) return { identifier: "" };
  if (!type) return { error: "The identifier has no type" };
  if (!identifier) return { error: `The ${type} is empty` };

  if (type === "ORCID" || type === "ROR") {
    const normalized = normalizeNameIdentifier(
      type === "ORCID" ? "orcid" : "ror",
      identifier,
    );

    return normalized
      ? { identifier: normalized }
      : { error: `"${identifier}" is not a valid ${type}` };
  }

  if (type === "ISNI") {
    return ISNI_PATTERN.test(identifier)
      ? { identifier }
      : { error: `"${identifier}" is not a valid ISNI` };
  }

  return { error: `Identifier type "${type}" is not recognized` };
};

/**
 * A creator as clients send it, for saving and importing. ORCIDs and ROR IDs
 * must be valid, and are reduced to the bare ID. Types are stored in uppercase.
 * The name that citations use is always made from the given and family names.
 */
export const creatorSchema = z
  .object({
    affiliation: field,
    // ROR ID of the affiliation. Older clients and export files don't have it
    affiliationIdentifier: field.default(""),
    // Replaced below, so it can't differ from the names it is made from
    creatorName: z.string().max(MAX_CREATOR_FIELD_LENGTH * 2 + 2),
    familyName: field,
    givenName: field.min(1),
    identifier: field,
    identifierType: field,
    nameType: z.enum(["Personal", "Organizational"]),
  })
  .transform(({ affiliationIdentifier, ...creator }, ctx) => {
    const name = [creator.givenName, creator.familyName]
      .filter(Boolean)
      .join(" ");

    const fail = (message: string) => {
      ctx.addIssue({ code: "custom", message: `${name}: ${message}` });

      return z.NEVER;
    };

    const identifierType = creator.identifierType.trim().toUpperCase();
    const checked = checkIdentifier(identifierType, creator.identifier.trim());

    if ("error" in checked) return fail(checked.error);

    const affiliationRor = normalizeNameIdentifier(
      "ror",
      affiliationIdentifier,
    );

    if (affiliationIdentifier.trim() && !affiliationRor) {
      return fail(
        `"${affiliationIdentifier}" is not a valid ROR for the affiliation`,
      );
    }

    if (affiliationRor && !creator.affiliation.trim()) {
      return fail("The affiliation's ROR needs an affiliation name");
    }

    return {
      ...creator,
      // Left out when empty, so that saving creators stored before this field
      // existed doesn't count as a change to the draft
      ...(affiliationRor && { affiliationIdentifier: affiliationRor }),
      creatorName: creator.familyName
        ? `${creator.familyName}, ${creator.givenName}`
        : creator.givenName,
      identifier: checked.identifier,
      identifierType,
    };
  });

/** Why a creator was refused, from a failed parse; undefined for other errors */
export const creatorIssueMessage = (error: z.ZodError): string | undefined =>
  error.issues.find(
    ({ code, path }) =>
      code === "custom" && (path[0] === "creators" || path.length === 1),
  )?.message;
