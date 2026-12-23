import { z } from "zod";

const resourceFields = z
  .object({
    title: z.string().min(1).max(MAX_RESOURCE_TITLE_LENGTH),
    description: z.string().max(MAX_RESOURCE_DESCRIPTION_LENGTH),
    identifier: z.string().min(1),
    identifierType: z.string().min(1),
    resourceSubType: z.string().optional(),
    resourceType: z
      .string()
      .refine(isValidResourceType, "Unknown resource type"),
    versionLabel: z.string().max(MAX_VERSION_LABEL_LENGTH),
  })
  .strict();

// A sub type is optional, but when given it must sit under the type
const subTypeFits = (body: {
  resourceSubType?: string;
  resourceType: string;
}) =>
  !body.resourceSubType ||
  isValidResourceSubType(body.resourceType, body.resourceSubType);

const subTypeError = {
  message: "Sub type does not belong to the resource type",
  path: ["resourceSubType"],
};

export const resourceCreateBodySchema = resourceFields
  .partial({ versionLabel: true })
  .refine(subTypeFits, subTypeError);

export const resourceUpdateBodySchema = resourceFields
  .extend({ updated: lastReadSchema })
  .refine(subTypeFits, subTypeError);

/** Throw a 400 if the identifier isn't written as its type requires */
export const requireValidIdentifier = (
  identifierType: string,
  identifier: string,
) => {
  const identifierError = validateIdentifier(identifierType, identifier);

  if (identifierError) {
    throw createError({
      statusCode: 400,
      statusMessage: identifierError,
    });
  }
};

export const hijackedTypeMessage = (identifierType: string) =>
  `The identifier type "${identifierType}" can't be used, because its website now belongs to someone else. Use a DOI or URL instead`;

/**
 * Throw a 400 if the site of an identifier type was hijacked. Only for a type
 * that is being chosen: a record that already has one can still be edited.
 */
export const requireUsableIdentifierType = (identifierType: string) => {
  if (isHijackedIdentifierType(identifierType)) {
    throw createError({
      message: hijackedTypeMessage(identifierType),
      statusCode: 400,
    });
  }
};
