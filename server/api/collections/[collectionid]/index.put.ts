import { z } from "zod";

const partialDateSchema = z
  .string()
  .refine(isPartialDate)
  .nullable()
  .default(null);

export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await collectionMinAdminPermission(event);

  const bodySchema = z
    .object({
      title: z.string().min(1).max(MAX_COLLECTION_TITLE_LENGTH),
      // Left as it is when not sent
      autoChangelog: z.boolean().optional(),
      description: z.string().max(MAX_DESCRIPTION_LENGTH),
      type: z.string().refine(isValidCollectionType),
      subjectIdentifier: z.string().trim().max(200).default(""),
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
      startDate: partialDateSchema,
      endDate: partialDateSchema,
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
      // Left as they are when not sent
      education: careerEntriesSchema.optional(),
      positions: careerEntriesSchema.optional(),
    })
    .strict()
    .refine(
      ({ endDate, startDate }) => isPartialDateRange(startDate, endDate),
      { message: "End date must be on or after the start date" },
    );

  const body = await readBody(event);

  // Check if the body is present
  if (!body) {
    throw createError({
      message: "Missing required fields",
      statusCode: 400,
    });
  }

  // Check if the body is valid
  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      message: "The provided parameters are invalid",
      statusCode: 400,
    });
  }

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const collection = await prisma.collection.findUnique({
    where: { id: collectionId, workspaceId: workspaceid },
  });

  if (!collection) {
    throw createError({
      message: "Collection not found",
      statusCode: 404,
    });
  }

  // Get the latest version of the collection
  const latestVersion = await prisma.version.findFirst({
    orderBy: { created: "desc" },
    where: { collectionId },
  });

  if (!latestVersion) {
    throw createError({
      message: "No version found",
      statusCode: 404,
    });
  }

  const {
    title,
    autoChangelog,
    description,
    type,
    subjectIdentifier,
    keywords,
    license,
    websiteUrl,
    startDate,
    endDate,
    fundingReferences,
    education,
    positions,
  } = parsedBody.data;

  // The identifier kind follows the collection type: a person is an ORCID, an
  // organization a ROR ID. Other types have no subject identifier
  const subject = normalizeSubjectIdentifier(type, subjectIdentifier);

  if (subject === false) {
    throw createError({
      message:
        type === "person"
          ? "The ORCID iD is not valid"
          : "The ROR ID is not valid",
      statusCode: 400,
    });
  }

  const start = parsePartialDate(startDate);
  const end = parsePartialDate(endDate);

  await prisma.$transaction(async (tx) => {
    await lockDraftVersion(tx, latestVersion.id);

    const updatedCollection = await tx.collection.update({
      data: {
        ...(autoChangelog === undefined ? {} : { autoChangelog }),
      },
      where: { id: collectionId },
    });

    // Update the version
    const updatedVersion = await tx.version.update({
      data: {
        collectionTitle: title,
        collectionDescription: description,
        type,
        subjectIdentifier: subject?.identifier ?? null,
        subjectIdentifierType: subject?.identifierType ?? null,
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
        ...(education && { education }),
        ...(positions && { positions }),
      },
      where: { id: latestVersion.id },
    });

    const changes = collectionDetailChanges(
      { ...latestVersion, ...collection },
      { ...updatedVersion, ...updatedCollection },
    );

    // The form can be saved without changing anything
    if (changes.length > 0) {
      await logActivity(tx, event, {
        action: "collection.update",
        collectionId,
        summary: changes.join(", "),
        versionId: latestVersion.id,
      });
    }
  });

  return {
    message: "Collection updated",
    statusCode: 200,
  };
});
