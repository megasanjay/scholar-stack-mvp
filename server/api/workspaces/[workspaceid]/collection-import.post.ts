import { z } from "zod";
import { createId } from "@paralleldrive/cuid2";
import type { Prisma } from "#shared/generated/client";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);
  const { user } = session;
  const userId = user.id;

  // Anyone who can create a collection here can import one
  await workspaceMinMemberPermission(event);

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
  // A year, month or day
  const dateSchema = z.string().refine(isPartialDate).nullish();

  // Only JSON files from the collection page's "Download metadata" menu are
  // accepted: they carry the format marker and no other fields
  const importSchema = z
    .object({
      format: z.literal(COLLECTION_EXPORT_FORMAT),
      formatVersion: z.literal(COLLECTION_EXPORT_FORMAT_VERSION),
      // The exported collection and version; ignored, since imports always
      // create a new collection
      collectionId: z.unknown().optional(),
      versionId: z.unknown().optional(),
      title: z
        .string()
        .min(1)
        .max(
          MAX_COLLECTION_TITLE_LENGTH,
          `The collection title is longer than ${MAX_COLLECTION_TITLE_LENGTH} characters`,
        ),
      // The exported version's name, publish date and notes; ignored, since
      // imports always start a new draft with an empty changelog
      version: z.string().optional(),
      publishedOn: z.unknown().optional(),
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
      // Files exported before these existed don't have them
      education: careerEntriesSchema.default([]),
      positions: careerEntriesSchema.default([]),
      subjectIdentifier: z.string().trim().max(200).nullish(),
      // Ignored: the identifier type is derived from the collection type
      subjectIdentifierType: z.unknown().optional(),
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
            // ID of the resource in this file that this one is a newer
            // version of
            newVersionOf: z.string().nullish(),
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
      statusMessage:
        tooBig?.message ??
        creatorIssueMessage(parsedImportData.error) ??
        "Invalid import file format",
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
    education,
    positions,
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
    } else if (isHijackedIdentifierType(resource.identifierType)) {
      importErrors.push(
        `Resource "${resource.title}": ${hijackedTypeMessage(resource.identifierType)}`,
      );
    }
  }

  for (const relation of relations?.external ?? []) {
    if (!relation.target && !relation.targetType) {
      continue;
    }

    const error = validateIdentifier(relation.targetType, relation.target);

    if (error) {
      importErrors.push(`External relation target: ${error}`);
    } else if (isHijackedIdentifierType(relation.targetType)) {
      importErrors.push(
        `External relation target: ${hijackedTypeMessage(relation.targetType)}`,
      );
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
          type: type || "other",
          subjectIdentifier: subject?.identifier ?? null,
          subjectIdentifierType: subject?.identifierType ?? null,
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
          education,
          positions,
          published: false,
        },
      });

      if (!version) {
        throw createError({
          statusCode: 500,
          statusMessage: "Failed to create version",
        });
      }

      // Map old IDs to new IDs before creating anything: a resource can come
      // before the one it's a new version of
      const newResources = resources.map((resourceData) => ({
        newResourceId: createId(),
        resourceData,
      }));

      // A Map, as the file's IDs can be any text, such as "constructor"
      const resourceIdMap = new Map(
        newResources.map(({ newResourceId, resourceData }) => [
          resourceData.id,
          newResourceId,
        ]),
      );

      // Created in bulk: one query for each would run out of time on a large
      // import
      await tx.resource.createMany({
        data: newResources.map(({ newResourceId, resourceData }) => {
          const { newVersionOf } = resourceData;

          return {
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
            // An imported resource's canonicalId is its own new ID
            lineageId:
              newVersionOf && newVersionOf !== resourceData.id
                ? (resourceIdMap.get(newVersionOf) ?? null)
                : null,
            versionId: version.id,
          };
        }),
      });

      // Relations already created. Repeats are skipped, keeping the first, as
      // a version with them can't be published
      const seenRelations = new Set<string>();
      const relationKey = (source: string, type: string, target: string) =>
        JSON.stringify([source, type, target]);

      const internalRelations: Prisma.InternalRelationCreateManyInput[] = [];

      // Create internal relations
      if (relations?.internal) {
        for (const relationData of relations.internal) {
          const newSourceId = resourceIdMap.get(relationData.sourceId);
          const newTargetId = resourceIdMap.get(relationData.targetId);

          if (!newSourceId || !newTargetId) {
            console.warn(
              "Skipping internal relation: source or target resource not found",
            );
            continue;
          }

          // A resource can't relate to itself, and publishing refuses it
          if (newSourceId === newTargetId) continue;

          const { type } = relationData;
          const mirror = mirrorRelationType(type);
          const key = relationKey(newSourceId, type, newTargetId);

          // The same type or its mirror in the other direction counts too
          if (
            seenRelations.has(key) ||
            seenRelations.has(relationKey(newTargetId, type, newSourceId)) ||
            (mirror &&
              seenRelations.has(relationKey(newTargetId, mirror, newSourceId)))
          ) {
            continue;
          }

          seenRelations.add(key);

          internalRelations.push({
            sourceId: newSourceId,
            targetId: newTargetId,
            type: relationData.type,
            resourceType: relationData.resourceType || null,
            action: "create",
            versionId: version.id,
          });
        }
      }

      await tx.internalRelation.createMany({ data: internalRelations });

      seenRelations.clear();

      const externalRelations: Prisma.ExternalRelationCreateManyInput[] = [];

      // Create external relations
      if (relations?.external) {
        for (const relationData of relations.external) {
          const newSourceId = resourceIdMap.get(relationData.sourceId);

          if (!newSourceId) {
            console.warn(
              "Skipping external relation: source resource not found",
            );
            continue;
          }

          const key = externalRelationKey({
            ...relationData,
            sourceId: newSourceId,
          });

          if (seenRelations.has(key)) continue;

          seenRelations.add(key);

          externalRelations.push({
            sourceId: newSourceId,
            target: relationData.target,
            targetType: relationData.targetType,
            type: relationData.type,
            resourceType: relationData.resourceType || null,
            action: "create",
            versionId: version.id,
          });
        }
      }

      await tx.externalRelation.createMany({ data: externalRelations });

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
