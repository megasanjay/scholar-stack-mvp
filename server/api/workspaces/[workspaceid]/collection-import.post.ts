import { z } from "zod";
import { nanoid } from "nanoid";
import { createId } from "@paralleldrive/cuid2";
import type { Prisma } from "#shared/generated/client";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);
  const { user } = session;
  const userId = user.id;

  // Check workspace admin permission
  await workspaceMinAdminPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  // Read JSON body
  const body = await readBody(event);

  if (!body) {
    throw createError({
      statusCode: 400,
      statusMessage: "No data provided",
    });
  }

  const importData = body;

  // Validate import data structure
  const creatorSchema = z
    .object({
      affiliation: z.string().max(MAX_CREATOR_FIELD_LENGTH),
      // "family, given"
      creatorName: z.string().max(MAX_CREATOR_FIELD_LENGTH * 2 + 2),
      familyName: z.string().max(MAX_CREATOR_FIELD_LENGTH),
      givenName: z.string().min(1).max(MAX_CREATOR_FIELD_LENGTH),
      identifier: z.string().max(MAX_CREATOR_FIELD_LENGTH),
      identifierType: z.string().max(MAX_CREATOR_FIELD_LENGTH),
      nameType: z.union([z.literal("Personal"), z.literal("Organizational")]),
    })
    .refine((data) => {
      if (data.identifierType && !data.identifier) {
        return false;
      }

      if (data.identifier && !data.identifierType) {
        return false;
      }

      return true;
    });

  // Exports carry a year, month or day. Older ones have ISO datetimes, which
  // always stood for a full day
  const dateSchema = z
    .union([
      z.iso.datetime().transform((value) => value.slice(0, 10)),
      z.string().refine(isPartialDate),
    ])
    .nullish();

  // Only JSON files from the collection page's "Download metadata" menu are
  // accepted: they carry the format marker and no other fields
  const importSchema = z
    .object({
      format: z.literal(COLLECTION_EXPORT_FORMAT),
      formatVersion: z.literal(COLLECTION_EXPORT_FORMAT_VERSION),
      title: z
        .string()
        .min(1)
        .max(
          MAX_COLLECTION_TITLE_LENGTH,
          `The collection title is longer than ${MAX_COLLECTION_TITLE_LENGTH} characters`,
        ),
      // The exported version's name and notes; ignored, since imports always
      // start a new draft with an empty changelog
      version: z.string().optional(),
      changelog: z.string().optional(),
      description: z.string(),
      type: z.string(),
      creators: z
        .array(creatorSchema)
        .max(
          MAX_CREATORS,
          `An import can have at most ${MAX_CREATORS} creators`,
        )
        .optional(),
      keywords: z.array(z.string().trim().min(1).max(100)).max(25).default([]),
      license: z.string().trim().max(100).default(""),
      websiteUrl: z
        .string()
        .trim()
        .max(2000)
        .refine((value) => value === "" || !!safeHttpUrl(value), {
          message: "Website must be an http(s) URL",
        })
        .default(""),
      startDate: dateSchema,
      endDate: dateSchema,
      fundingReferences: z
        .array(
          z
            .object({
              funderName: z.string().trim().min(1).max(500),
              funderIdentifier: z.string().trim().max(500).default(""),
              funderIdentifierType: z
                .enum(["ROR", "Crossref Funder ID", "Other", ""])
                .default(""),
              awardNumber: z.string().trim().max(200).default(""),
              awardTitle: z.string().trim().max(500).default(""),
            })
            .strict(),
        )
        .max(25)
        .default([]),
      // The identifier type is derived from the collection type on import
      subjectIdentifier: z.string().trim().max(200).nullish(),
      resources: z
        .array(
          z.object({
            id: z.string(),
            title: z
              .string()
              .max(
                MAX_RESOURCE_TITLE_LENGTH,
                `A resource title is longer than ${MAX_RESOURCE_TITLE_LENGTH} characters`,
              ),
            description: z.string().optional(),
            identifier: z.string(),
            identifierType: z.string(),
            resourceType: z.string(),
            resourceSubType: z.string().nullish(),
            versionLabel: z
              .string()
              .max(
                MAX_VERSION_LABEL_LENGTH,
                `A version label is longer than ${MAX_VERSION_LABEL_LENGTH} characters`,
              )
              .nullish(),
          }),
        )
        .max(
          MAX_IMPORT_RESOURCES,
          `An import can have at most ${MAX_IMPORT_RESOURCES} resources`,
        ),
      relations: z
        .object({
          internal: z
            .array(
              z.object({
                sourceId: z.string(),
                targetId: z.string(),
                type: z.string(),
                resourceType: z.string().nullish(),
                // Exports made when each relation was stored twice mark the
                // reverse copy with mirror: true. Those rows are skipped
                mirror: z.boolean().optional(),
              }),
            )
            .max(
              MAX_IMPORT_RELATIONS,
              `An import can have at most ${MAX_IMPORT_RELATIONS} relations of each kind`,
            )
            .optional(),
          external: z
            .array(
              z.object({
                sourceId: z.string(),
                target: z.string(),
                targetType: z.string(),
                type: z.string(),
                resourceType: z.string().nullish(),
              }),
            )
            .max(
              MAX_IMPORT_RELATIONS,
              `An import can have at most ${MAX_IMPORT_RELATIONS} relations of each kind`,
            )
            .optional(),
        })
        .optional(),
    })
    .strict()
    .refine(
      ({ endDate, startDate }) => isPartialDateRange(startDate, endDate),
      { message: "End date must be on or after the start date" },
    );

  const isExportFile =
    typeof importData === "object" &&
    importData !== null &&
    importData.format === COLLECTION_EXPORT_FORMAT;

  if (!isExportFile) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "This file isn't a collection export. Use Download metadata → JSON on a collection page to create one",
    });
  }

  if (importData.formatVersion !== COLLECTION_EXPORT_FORMAT_VERSION) {
    throw createError({
      statusCode: 400,
      statusMessage: "This export was made with an unsupported version",
    });
  }

  const parsedImportData = importSchema.safeParse(importData);

  if (!parsedImportData.success) {
    // Say which limit was passed, since the file itself is fine
    const tooBig = parsedImportData.error.issues.find(
      (issue) => issue.code === "too_big",
    );

    throw createError({
      statusCode: 400,
      statusMessage: tooBig?.message ?? "Invalid import file format",
    });
  }

  const {
    title,
    description,
    type,
    creators,
    keywords,
    license,
    websiteUrl,
    startDate,
    endDate,
    fundingReferences,
    subjectIdentifier,
    resources,
    relations,
  } = parsedImportData.data;

  const start = parsePartialDate(startDate);
  const end = parsePartialDate(endDate);

  // Re-derive the subject identifier from the collection type, as edits do
  const subject = normalizeSubjectIdentifier(type, subjectIdentifier ?? "");

  if (subject === false) {
    throw createError({
      statusCode: 400,
      statusMessage:
        type === "person"
          ? "The ORCID iD in the import file is not valid"
          : "The ROR ID in the import file is not valid",
    });
  }

  // Check identifiers, types and lengths before creating anything.
  // Drafts may be exported with an empty identifier, so only non-empty values are checked.
  const importErrors: string[] = [];

  if (type && !isValidCollectionType(type)) {
    importErrors.push(`Collection type "${type}" is not recognized`);
  }

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    importErrors.push(
      `The collection description is longer than ${MAX_DESCRIPTION_LENGTH} characters`,
    );
  }

  for (const resource of resources) {
    if (resource.resourceType && !isValidResourceType(resource.resourceType)) {
      importErrors.push(
        `Resource "${resource.title}": type "${resource.resourceType}" is not recognized`,
      );
    }

    if ((resource.description ?? "").length > MAX_RESOURCE_DESCRIPTION_LENGTH) {
      importErrors.push(
        `Resource "${resource.title}": description is longer than ${MAX_RESOURCE_DESCRIPTION_LENGTH} characters`,
      );
    }
  }

  for (const relation of [
    ...(relations?.internal ?? []),
    ...(relations?.external ?? []),
  ]) {
    if (!isValidRelationType(relation.type)) {
      importErrors.push(`Relation type "${relation.type}" is not recognized`);
    }

    if (relation.resourceType && !isValidResourceType(relation.resourceType)) {
      importErrors.push(
        `Relation target type "${relation.resourceType}" is not recognized`,
      );
    }
  }

  for (const resource of resources) {
    if (!resource.identifier && !resource.identifierType) {
      continue;
    }

    const error = validateIdentifier(
      resource.identifierType,
      resource.identifier,
    );

    if (error) {
      importErrors.push(`Resource "${resource.title}": ${error}`);
    }
  }

  for (const relation of relations?.external ?? []) {
    if (!relation.target && !relation.targetType) {
      continue;
    }

    const error = validateIdentifier(relation.targetType, relation.target);

    if (error) {
      importErrors.push(`External relation target: ${error}`);
    }
  }

  if (importErrors.length > 0) {
    // The import page shows the status message, so lead with a real problem
    const more = importErrors.length - 1;

    throw createError({
      data: { errors: importErrors },
      statusCode: 400,
      statusMessage:
        more > 0 ? `${importErrors[0]} (and ${more} more)` : importErrors[0],
    });
  }

  // Import everything in one transaction so a failure can't leave a
  // half-imported collection
  const collection = await prisma.$transaction(
    async (tx) => {
      // Create the collection
      const created = await tx.collection.create({
        data: {
          CollectionAccess: {
            create: {
              role: "admin",
              userId,
            },
          },
          imageUrl: `https://api.dicebear.com/11.x/squircles/svg?seed=${nanoid()}&animation=true`,
          type: type || "other",
          subjectIdentifier: subject?.identifier ?? null,
          subjectIdentifierType: subject?.identifierType ?? null,
          workspaceId: workspaceid,
        },
      });

      if (!created) {
        throw createError({
          statusCode: 500,
          statusMessage: "Failed to create collection",
        });
      }

      // Create the version
      // Exports leave out creatorIndex; the list order is the creator order
      const creatorsJson = (creators ?? []).map((creator, creatorIndex) => ({
        ...creator,
        creatorIndex,
      })) as Prisma.JsonArray;

      const version = await tx.version.create({
        data: {
          collectionId: created.id,
          collectionTitle: title,
          collectionDescription: description || "",
          // Imports always start as a fresh draft
          name: "Draft",
          changelog: "",
          creators: creatorsJson,
          // Dedupe case-insensitively, keeping the first spelling
          keywords: keywords.filter(
            (keyword, index) =>
              keywords.findIndex(
                (other) => other.toLowerCase() === keyword.toLowerCase(),
              ) === index,
          ),
          license,
          websiteUrl,
          startDate: start.date,
          startDatePrecision: start.precision,
          endDate: end.date,
          endDatePrecision: end.precision,
          fundingReferences,
          published: false,
        },
      });

      if (!version) {
        throw createError({
          statusCode: 500,
          statusMessage: "Failed to create version",
        });
      }

      // Create resources and map old IDs to new IDs
      const resourceIdMap: Record<string, string> = {};

      for (const resourceData of resources) {
        const newResourceId = createId();

        const resource = await tx.resource.create({
          data: {
            id: newResourceId,
            title: resourceData.title,
            description: resourceData.description || "",
            identifier: resourceData.identifier,
            identifierType: resourceData.identifierType,
            resourceType: resourceData.resourceType || "Other",
            // Imports may carry retired or mismatched sub types; drop those
            resourceSubType: isValidResourceSubType(
              resourceData.resourceType,
              resourceData.resourceSubType,
            )
              ? (resourceData.resourceSubType ?? null)
              : null,
            versionLabel: resourceData.versionLabel || null,
            action: "create",
            canonicalId: newResourceId,
            versionId: version.id,
          },
        });

        // Map old ID to new ID
        resourceIdMap[resourceData.id] = resource.id;
      }

      // Create internal relations
      if (relations?.internal) {
        for (const relationData of relations.internal) {
          if (relationData.mirror) continue;

          const newSourceId = resourceIdMap[relationData.sourceId];
          const newTargetId = resourceIdMap[relationData.targetId];

          if (!newSourceId || !newTargetId) {
            console.warn(
              "Skipping internal relation: source or target resource not found",
            );
            continue;
          }

          await tx.internalRelation.create({
            data: {
              sourceId: newSourceId,
              targetId: newTargetId,
              type: relationData.type,
              resourceType: relationData.resourceType || null,
              action: "create",
              versionId: version.id,
            },
          });
        }
      }

      // Create external relations
      if (relations?.external) {
        for (const relationData of relations.external) {
          const newSourceId = resourceIdMap[relationData.sourceId];

          if (!newSourceId) {
            console.warn(
              "Skipping external relation: source resource not found",
            );
            continue;
          }

          await tx.externalRelation.create({
            data: {
              sourceId: newSourceId,
              target: relationData.target,
              targetType: relationData.targetType,
              type: relationData.type,
              resourceType: relationData.resourceType || null,
              action: "create",
              versionId: version.id,
            },
          });
        }
      }

      // One entry, not one for each resource and relation
      await logActivity(tx, event, {
        action: "collection.import",
        collectionId: created.id,
        summary: `${resources.length} ${resources.length === 1 ? "resource" : "resources"}`,
        versionId: version.id,
      });

      await logActivity(tx, event, {
        action: "collection.importIn",
        summary: title,
        workspaceId: workspaceid,
      });

      return created;
    },
    { timeout: 30_000 },
  );

  return {
    collectionId: collection.id,
    statusCode: 201,
    message: "Collection imported successfully",
  };
});
