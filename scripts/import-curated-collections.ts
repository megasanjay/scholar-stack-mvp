/**
 * Import curated collections of real research outputs into the ghost
 * account's "Curated Collections" workspace. The batch files are written by an
 * agent following dev/curated-collections/prompt.md; the workflow is in
 * dev/curated-collections/README.md.
 *
 *   pnpm scripts:curated:import ~/Downloads/session-batch-3/*.json --dry-run
 *   pnpm scripts:curated:import ~/Downloads/session-batch-3/*.json
 *   pnpm scripts:curated:import <file> --draft    # leave the changes unpublished
 *   pnpm scripts:curated:history                  # only rewrite history.md
 *   pnpm scripts:curated:schema                   # only rewrite batch.schema.json
 *
 * The import is idempotent: a collection matches an existing one by its
 * collectionId or by its title, a resource by its identifier and version
 * label, and anything already there is left alone. Running a batch twice
 * changes nothing the second time. Each collection that changed gets a new
 * published version, made the way the app does it (scripts/lib/drafts.ts).
 *
 * After an import, scripts/data/curated/history.md is rewritten from the
 * database so the agent knows what is already registered. Commit it with the
 * batch so the agent can read it from GitHub.
 *
 * Every batch is checked in full before anything is written. Each collection
 * is imported in its own transaction, so a failure leaves no half-made
 * collection behind.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { createId } from "@paralleldrive/cuid2";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import COLLECTION_TYPE_JSON from "../app/assets/json/collection-type.json";
import RELATION_TYPE_JSON from "../app/assets/json/relation-type.json";
import RESOURCE_SUB_TYPE_JSON from "../app/assets/json/resource-sub-type.json";
import RESOURCE_TYPE_JSON from "../app/assets/json/resource-type.json";
import {
  cloneNextDraft,
  identifierKey,
  publishDraft,
  type Tx,
  VERSION_RELATION_TYPES,
} from "./lib/drafts";
import {
  ensureGhostWorkspace,
  GHOST_USER_ID,
  GHOST_WORKSPACE_ID,
} from "../server/utils/user/ghostUser";
import { type Prisma, PrismaClient } from "../shared/generated/client";
import {
  MAX_IDENTIFIER_LENGTH,
  normalizeSubjectIdentifier,
  validateIdentifier,
} from "../shared/utils/identifier";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_RESOURCE_DESCRIPTION_LENGTH,
} from "../shared/utils/limits";
import {
  isPartialDate,
  isPartialDateRange,
  parsePartialDate,
} from "../shared/utils/partialDate";
import { isValidResourceSubType } from "../shared/utils/resourceType";

const CURATED_DIR = path.join(import.meta.dirname, "data", "curated");
const HISTORY_FILE = path.join(CURATED_DIR, "history.md");
const SCHEMA_FILE = path.join(CURATED_DIR, "batch.schema.json");
const LEDGER_FILE = path.join(CURATED_DIR, "imported.json");
const BATCHES_DIR = path.join(CURATED_DIR, "batches");

class UsageError extends Error {}

/** Thrown at the end of a --dry-run transaction to undo it */
class DryRunRollback extends Error {}

/*
 * ---------------------------------------------------------------------------
 * Batch format
 * ---------------------------------------------------------------------------
 */

const values = <T extends { value: string }>(items: T[]) =>
  items.map((i) => i.value) as [string, ...string[]];

const relationType = z
  .enum(values(RELATION_TYPE_JSON))
  .describe(
    "DataCite relation type, read as <source> <type> <target>: a paper References a dataset, a dataset IsDescribedBy a paper, software IsDocumentedBy a paper",
  );

const resourceType = z
  .enum(values(RESOURCE_TYPE_JSON))
  .describe("DataCite resourceTypeGeneral");

const ref = z
  .string()
  .trim()
  .min(1)
  .describe(
    "A resource of this collection: the ref of a resource in this batch, or the identifier of one already in the collection (see history.md). Write identifier@versionLabel when the identifier is listed with more than one version label",
  );

/** A bare ORCID iD (0000-0002-1825-0097) or ROR ID (03yrm5c26), so batch.schema.json rejects "ror:..." and resolver links */
const BARE_PERSON_OR_ORG_ID =
  /^(\d{4}-\d{4}-\d{4}-\d{3}[\dX]|0[a-z0-9]{6}\d{2})$/;
const BARE_PERSON_OR_ORG_ID_MESSAGE =
  "Write the bare ORCID iD (0000-0002-1825-0097) or ROR ID (03yrm5c26), without an 'orcid:' or 'ror:' prefix or a resolver link";

const resourceSchema = z
  .object({
    ref: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe(
        "Short handle to point relations at this resource, unique in the collection, e.g. paper-main. Defaults to the identifier",
      ),
    identifierType: z
      .string()
      .trim()
      .min(1)
      .describe(
        "`value` of an entry in app/assets/json/prefix.json (doi, github, arxiv, pubmed, pmc, clinicaltrials, swh, rrid, ...), or url",
      ),
    identifier: z
      .string()
      .trim()
      .min(1)
      .max(MAX_IDENTIFIER_LENGTH)
      .describe(
        "The bare identifier that matches the type's pattern, not a resolver link: 10.1038/s41586-021-03819-2, not https://doi.org/10.1038/...",
      ),
    versionLabel: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe(
        "Release of the resource, e.g. v2.1.0. Needed on both ends of IsNewVersionOf, IsPreviousVersionOf and IsVersionOf",
      ),
    title: z.string().trim().min(1).max(500),
    description: z
      .string()
      .trim()
      .max(MAX_RESOURCE_DESCRIPTION_LENGTH)
      .default("")
      .describe("Plain text, from the resource's own abstract or README"),
    resourceType,
    resourceSubType: z
      .enum(values(RESOURCE_SUB_TYPE_JSON))
      .optional()
      .describe(
        "Finer type; must belong to resourceType (parentType in resource-sub-type.json)",
      ),
    newVersionOf: ref
      .optional()
      .describe(
        "The earlier release this one replaces. Adds an IsNewVersionOf relation and keeps both in one lineage. Both need a versionLabel",
      ),
    sources: z
      .array(z.url())
      .min(1)
      .describe(
        "Pages where you confirmed the identifier resolves and the metadata is right. Checked by a person, not imported",
      ),
  })
  .strict();

const relationSchema = z
  .object({
    source: ref,
    type: relationType,
    target: ref,
  })
  .strict();

const externalRelationSchema = z
  .object({
    source: ref,
    type: relationType,
    targetType: z
      .string()
      .trim()
      .min(1)
      .describe("Identifier type of the target, as for resources"),
    target: z
      .string()
      .trim()
      .min(1)
      .max(MAX_IDENTIFIER_LENGTH)
      .describe("Bare identifier of something outside the collection"),
    resourceType: resourceType.describe("What the target is"),
  })
  .strict();

const creatorSchema = z
  .object({
    nameType: z.enum(["Personal", "Organizational"]),
    givenName: z
      .string()
      .trim()
      .min(1)
      .describe("Given name, or the organization's full name"),
    familyName: z
      .string()
      .trim()
      .default("")
      .describe("Empty for organizations"),
    affiliation: z.string().trim().default(""),
    identifier: z
      .string()
      .trim()
      .regex(BARE_PERSON_OR_ORG_ID, BARE_PERSON_OR_ORG_ID_MESSAGE)
      .or(z.literal(""))
      .default("")
      .describe(
        "Bare ORCID iD for a person (0000-0002-1825-0097), bare ROR ID for an organization (03yrm5c26). Leave empty rather than guess",
      ),
  })
  .strict();

const fundingSchema = z
  .object({
    funderName: z.string().trim().min(1).max(500),
    funderIdentifier: z
      .string()
      .trim()
      .max(500)
      .default("")
      .describe("https://ror.org/<id> or a Crossref Funder ID"),
    funderIdentifierType: z
      .enum(["ROR", "Crossref Funder ID", "Other", ""])
      .default(""),
    awardNumber: z.string().trim().max(200).default(""),
    awardTitle: z.string().trim().max(500).default(""),
  })
  .strict();

const partialDateSchema = z
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/)
  .refine(isPartialDate, "Not a real date")
  .describe("YYYY, YYYY-MM or YYYY-MM-DD, as precise as the source");

const collectionSchema = z
  .object({
    collectionId: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "To add to a collection that already exists, its id from history.md. Leave out for a new collection",
      ),
    type: z.enum(values(COLLECTION_TYPE_JSON)),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(MAX_DESCRIPTION_LENGTH),
    subjectIdentifier: z
      .string()
      .trim()
      .regex(BARE_PERSON_OR_ORG_ID, BARE_PERSON_OR_ORG_ID_MESSAGE)
      .optional()
      .describe(
        "Who the collection is about: the bare ORCID iD for a person collection, the bare ROR ID for an organization collection",
      ),
    websiteUrl: z
      .url()
      .max(2000)
      .or(z.literal("").transform(() => undefined))
      .optional()
      .describe("The home page. Leave out (or empty) when there is none"),
    keywords: z.array(z.string().trim().min(1).max(100)).max(25).optional(),
    license: z
      .string()
      .trim()
      .max(100)
      .optional()
      .describe(
        "SPDX identifier for the collection's metadata, usually CC0-1.0 or CC-BY-4.0",
      ),
    startDate: partialDateSchema.nullable().optional(),
    endDate: partialDateSchema.nullable().optional(),
    fundingReferences: z.array(fundingSchema).max(25).optional(),
    creators: z.array(creatorSchema).optional(),
    changelog: z
      .string()
      .trim()
      .max(5000)
      .optional()
      .describe(
        "Markdown for this version's changelog. Written for you from the changes when left out",
      ),
    resources: z.array(resourceSchema).default([]),
    relations: z.array(relationSchema).default([]),
    externalRelations: z.array(externalRelationSchema).default([]),
    remove: z
      .array(ref)
      .default([])
      .describe(
        "Resources already in the collection to take out (retracted, superseded with no new release, wrongly added)",
      ),
  })
  .strict();

const batchSchema = z
  .object({
    $schema: z.string().optional(),
    batch: z
      .string()
      .trim()
      .min(1)
      .describe("Name of this batch, e.g. 2026-12-09-ai-readi"),
    notes: z
      .string()
      .optional()
      .describe("Anything the reviewer should know. Not imported"),
    collections: z.array(collectionSchema).min(1),
  })
  .strict();

type Batch = z.infer<typeof batchSchema>;
type BatchCollection = z.infer<typeof collectionSchema>;
type BatchResource = z.infer<typeof resourceSchema>;

/*
 * ---------------------------------------------------------------------------
 * Checks that need no database
 * ---------------------------------------------------------------------------
 */

const refOf = (r: BatchResource) => r.ref ?? r.identifier;

const checkCollection = (c: BatchCollection) => {
  const errors: string[] = [];
  const refs = new Set<string>();
  const keys = new Set<string>();

  for (const r of c.resources) {
    const at = `resource ${refOf(r)}`;

    const identifierError = validateIdentifier(r.identifierType, r.identifier);

    if (identifierError) errors.push(`${at}: ${identifierError}`);

    if (
      r.resourceSubType &&
      !isValidResourceSubType(r.resourceType, r.resourceSubType)
    ) {
      errors.push(
        `${at}: sub type ${r.resourceSubType} does not belong to ${r.resourceType}`,
      );
    }

    if (r.newVersionOf && !r.versionLabel) {
      errors.push(`${at}: a new release needs a versionLabel`);
    }

    if (refs.has(refOf(r))) errors.push(`${at}: ref is used twice`);
    refs.add(refOf(r));

    if (keys.has(identifierKey(r))) {
      errors.push(`${at}: identifier and version label are listed twice`);
    }
    keys.add(identifierKey(r));
  }

  for (const r of c.externalRelations) {
    const identifierError = validateIdentifier(r.targetType, r.target);

    if (identifierError) {
      errors.push(`external relation to ${r.target}: ${identifierError}`);
    }
  }

  for (const creator of c.creators ?? []) {
    if (!creator.identifier) continue;

    const type = creator.nameType === "Personal" ? "orcid" : "ror";
    const identifierError = validateIdentifier(type, creator.identifier);

    if (identifierError) {
      errors.push(`creator ${creator.givenName}: ${identifierError}`);
    }
  }

  if (
    c.subjectIdentifier &&
    normalizeSubjectIdentifier(c.type, c.subjectIdentifier) === false
  ) {
    errors.push(
      `subjectIdentifier ${c.subjectIdentifier} is not valid for a ${c.type} collection`,
    );
  }

  if (!isPartialDateRange(c.startDate, c.endDate)) {
    errors.push("endDate is before startDate");
  }

  return errors;
};

/** Read and check a batch file, or explain everything wrong with it */
const loadBatch = async (
  file: string,
): Promise<{ batch: Batch; sha256: string }> => {
  let json: unknown;
  let text: string;

  try {
    text = await readFile(file, "utf8");
    json = JSON.parse(text);
  } catch (error) {
    throw new UsageError(`${file}: ${(error as Error).message}`);
  }

  const parsed = batchSchema.safeParse(json);

  if (!parsed.success) {
    throw new UsageError(`${file}:\n${z.prettifyError(parsed.error)}`);
  }

  const errors = parsed.data.collections.flatMap((c, i) =>
    checkCollection(c).map((e) => `collections[${i}] ${c.title}: ${e}`),
  );

  if (errors.length > 0) {
    throw new UsageError(`${file}:\n  ${errors.join("\n  ")}`);
  }

  return {
    batch: parsed.data,
    sha256: createHash("sha256").update(text).digest("hex"),
  };
};

/*
 * ---------------------------------------------------------------------------
 * Ledger of imported batches
 * ---------------------------------------------------------------------------
 */

/**
 * Batches already imported, by database, so a batch is applied once: each one
 * describes its collections as they were when it was written, and replaying
 * an old one after a newer one would undo the newer changes.
 */
interface LedgerEntry {
  file: string;
  sha256: string;
  importedAt: string;
  collections: number[];
}

type Ledger = Record<string, Record<string, LedgerEntry>>;

/**
 * Names a database in the ledger without writing its address into a file
 * that is committed to a public repository
 */
const databaseKey = (databaseUrl: string) => {
  const { hostname, pathname, port } = new URL(databaseUrl);

  return createHash("sha256")
    .update(`${hostname}:${port || "5432"}${pathname}`)
    .digest("hex")
    .slice(0, 12);
};

const readLedger = async (): Promise<Ledger> => {
  try {
    return JSON.parse(await readFile(LEDGER_FILE, "utf8")) as Ledger;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};

    throw error;
  }
};

/** The folder each agent session writes its batches to, e.g. session-batch-3 */
const SESSION_FOLDER = /^session-batch-\d+$/;

/**
 * Copy a batch imported from outside the repository (LocalSend drops files in
 * ~/Downloads) into scripts/data/curated/batches/, so it can be committed. A
 * batch from a session-batch-<n> folder keeps that folder.
 * @returns where the batch file is kept
 */
const keepBatchFile = async (file: string, sha256: string) => {
  const source = path.resolve(file);

  if (!path.relative(BATCHES_DIR, source).startsWith("..")) return source;

  const session = path.basename(path.dirname(source));
  const folder = SESSION_FOLDER.test(session)
    ? path.join(BATCHES_DIR, session)
    : BATCHES_DIR;

  await mkdir(folder, { recursive: true });

  const name = path.basename(source, ".json");
  let target = path.join(folder, `${name}.json`);

  // Never overwrite a different batch that happens to share the name
  const existing = await readFile(target, "utf8").catch(() => undefined);

  if (
    existing !== undefined &&
    createHash("sha256").update(existing).digest("hex") !== sha256
  ) {
    target = path.join(folder, `${name}-${sha256.slice(0, 8)}.json`);
  }

  await copyFile(source, target);

  return target;
};

const writeLedger = (ledger: Ledger) =>
  writeFile(LEDGER_FILE, `${JSON.stringify(ledger, null, 2)}\n`);

/*
 * ---------------------------------------------------------------------------
 * Import
 * ---------------------------------------------------------------------------
 */

type DraftResource = Prisma.ResourceGetPayload<object>;

interface Changes {
  added: string[];
  changed: string[];
  removed: string[];
  skipped: string[];
}

const toCreators = (creators: NonNullable<BatchCollection["creators"]>) =>
  // The shape server/api/collections/[collectionid]/creators/index.put.ts stores
  creators.map((c, creatorIndex) => ({
    affiliation: c.affiliation,
    creatorIndex,
    creatorName: c.familyName ? `${c.familyName}, ${c.givenName}` : c.givenName,
    familyName: c.familyName,
    givenName: c.givenName,
    identifier: c.identifier,
    identifierType: c.identifier
      ? c.nameType === "Personal"
        ? "ORCID"
        : "ROR"
      : "",
    nameType: c.nameType,
  }));

/** JSON with object keys sorted, so key order never counts as a change */
const stableJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );

const sameJson = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

/** The metadata a batch sets on the draft, leaving out what it doesn't mention */
const versionData = (c: BatchCollection) => {
  const data: Prisma.VersionUpdateInput = {
    collectionDescription: c.description,
    collectionTitle: c.title,
  };

  if (c.creators) data.creators = toCreators(c.creators);
  if (c.keywords) data.keywords = c.keywords;
  if (c.license !== undefined) data.license = c.license;
  if (c.websiteUrl !== undefined) data.websiteUrl = c.websiteUrl;

  if (c.startDate !== undefined) {
    const { date, precision } = parsePartialDate(c.startDate);

    data.startDate = date;
    data.startDatePrecision = precision;
  }

  if (c.endDate !== undefined) {
    const { date, precision } = parsePartialDate(c.endDate);

    data.endDate = date;
    data.endDatePrecision = precision;
  }

  if (c.fundingReferences) data.fundingReferences = c.fundingReferences;

  return data;
};

const METADATA_LABELS: Record<string, string> = {
  collectionDescription: "description",
  collectionTitle: "title",
  creators: "creators",
  endDate: "end date",
  endDatePrecision: "end date",
  fundingReferences: "funding",
  keywords: "keywords",
  license: "license",
  startDate: "start date",
  startDatePrecision: "start date",
  websiteUrl: "website",
};

/** The label of each field, once for fields that share one */
const metadataLabels = (fields: string[]) => [
  ...new Set(fields.map((field) => METADATA_LABELS[field])),
];

/**
 * Metadata fields the batch (or another version) sets to something other
 * than what the version holds. Fields left out of `data` don't count. Fields
 * that share a label (a date and its precision) change together.
 */
const changedMetadata = (data: object, version: object) => {
  const changed = Object.keys(METADATA_LABELS).filter(
    (field) =>
      field in data &&
      !sameJson(
        (data as Record<string, unknown>)[field],
        (version as Record<string, unknown>)[field],
      ),
  );

  const labels = new Set(metadataLabels(changed));

  return Object.keys(METADATA_LABELS).filter(
    (field) => field in data && labels.has(METADATA_LABELS[field]),
  );
};

/** The versioned metadata of a version, for comparing two versions */
const metadataOf = (version: Prisma.VersionGetPayload<object>) =>
  Object.fromEntries(
    Object.keys(METADATA_LABELS).map((field) => [
      field,
      version[field as keyof typeof version],
    ]),
  );

/**
 * A collection's open draft and what it holds, for changes that never repeat
 * an identifier or a relation already in it
 */
class Draft {
  resources: DraftResource[] = [];
  internal: Prisma.InternalRelationGetPayload<object>[] = [];
  external: Prisma.ExternalRelationGetPayload<object>[] = [];
  /** Batch refs to the resources they made or matched */
  private readonly refs = new Map<string, DraftResource>();
  /** Relations this import added, between resources and to the outside */
  linksAdded = 0;

  constructor(
    private readonly tx: Tx,
    readonly versionId: number,
  ) {}

  async load() {
    const version = await this.tx.version.findUniqueOrThrow({
      include: {
        ExternalRelation: true,
        InternalRelation: true,
        Resource: true,
      },
      where: { id: this.versionId },
    });

    this.resources = version.Resource;
    this.internal = version.InternalRelation;
    this.external = version.ExternalRelation;

    return this;
  }

  get live() {
    return this.resources.filter((r) => r.action !== "delete");
  }

  /** Changes made in the app since the last publish */
  get hasResourceChanges() {
    return [...this.resources, ...this.internal, ...this.external].some(
      (item) => item.action !== "clone",
    );
  }

  find(r: BatchResource) {
    return this.resources.find((d) => identifierKey(d) === identifierKey(r));
  }

  remember(r: BatchResource, resource: DraftResource) {
    this.refs.set(refOf(r), resource);
  }

  /**
   * Whether a ref names this resource: by its batch ref, its identifier, or
   * identifier@versionLabel
   */
  matches(r: DraftResource, value: string) {
    if (this.refs.get(value)?.id === r.id) return true;

    const same = (a: string | null | undefined, b: string) =>
      a?.trim().toLowerCase() === b.toLowerCase();

    if (same(r.identifier, value)) return true;

    const at = value.lastIndexOf("@");

    return (
      at > 0 &&
      same(r.identifier, value.slice(0, at)) &&
      same(r.versionLabel, value.slice(at + 1))
    );
  }

  /** A resource by batch ref, or by identifier (optionally @versionLabel) */
  resolve(value: string) {
    const byRef = this.refs.get(value);

    if (byRef && byRef.action !== "delete") return byRef;

    const matches = this.live.filter((r) => this.matches(r, value));

    if (matches.length === 1) return matches[0]!;

    throw new Error(
      matches.length === 0
        ? `No resource ${value} in this collection`
        : `${value} matches ${matches.length} resources: write identifier@versionLabel`,
    );
  }

  /** Add a resource, or bring an existing one's metadata up to date */
  async upsertResource(r: BatchResource, changes: Changes) {
    const fields = {
      title: r.title,
      description: r.description,
      resourceSubType: r.resourceSubType ?? null,
      resourceType: r.resourceType,
    };

    const existing = this.find(r);

    if (existing) {
      const differs =
        existing.action === "delete" ||
        Object.entries(fields).some(
          ([key, value]) => existing[key as keyof typeof fields] !== value,
        );

      if (differs) {
        const action = existing.action === "create" ? "create" : "update";

        Object.assign(
          existing,
          await this.tx.resource.update({
            data: { ...fields, action },
            where: { id: existing.id },
          }),
        );

        changes.changed.push(`Updated ${r.title}`);
      }

      this.remember(r, existing);

      return;
    }

    const id = createId();
    const previous = r.newVersionOf ? this.resolve(r.newVersionOf) : undefined;

    const resource = await this.tx.resource.create({
      data: {
        id,
        ...fields,
        action: "create",
        canonicalId: id,
        identifier: r.identifier,
        identifierType: r.identifierType,
        lineageId: previous?.canonicalId ?? null,
        versionId: this.versionId,
        versionLabel: r.versionLabel ?? null,
      },
    });

    this.resources.push(resource);
    this.remember(r, resource);

    changes.added.push(
      r.versionLabel ? `${r.title} ${r.versionLabel}` : r.title,
    );

    if (previous) {
      if (!previous.versionLabel) {
        throw new Error(
          `${refOf(r)} is a new version of ${r.newVersionOf}, which has no version label`,
        );
      }

      await this.addRelation(resource, previous, "IsNewVersionOf", changes);
    }
  }

  /** At most one relation between any two resources, in either direction */
  async addRelation(
    source: DraftResource,
    target: DraftResource,
    type: string,
    changes: Changes,
  ) {
    if (source.id === target.id) {
      throw new Error(`${source.title} cannot relate to itself`);
    }

    const existing = this.internal.find(
      (r) =>
        r.action !== "delete" &&
        ((r.sourceId === source.id && r.targetId === target.id) ||
          (r.sourceId === target.id && r.targetId === source.id)),
    );

    if (existing) {
      if (existing.type !== type || existing.sourceId !== source.id) {
        changes.skipped.push(
          `${source.title} ${type} ${target.title}: they are already related (${existing.type})`,
        );
      }

      return;
    }

    if (
      VERSION_RELATION_TYPES.has(type) &&
      (!source.versionLabel || !target.versionLabel)
    ) {
      throw new Error(
        `${source.title} ${type} ${target.title} needs a version label on both resources`,
      );
    }

    this.linksAdded++;
    this.internal.push(
      await this.tx.internalRelation.create({
        data: {
          action: "create",
          resourceType: target.resourceType,
          sourceId: source.id,
          targetId: target.id,
          type,
          versionId: this.versionId,
        },
      }),
    );
  }

  async addExternalRelation(r: z.infer<typeof externalRelationSchema>) {
    const source = this.resolve(r.source);

    const exists = this.external.some(
      (e) =>
        e.action !== "delete" &&
        e.sourceId === source.id &&
        e.target.toLowerCase() === r.target.toLowerCase() &&
        e.type === r.type,
    );

    if (exists) return;

    if (VERSION_RELATION_TYPES.has(r.type) && !source.versionLabel) {
      throw new Error(
        `${source.title} ${r.type} ${r.target} needs a version label on ${source.title}`,
      );
    }

    this.linksAdded++;
    this.external.push(
      await this.tx.externalRelation.create({
        data: {
          action: "create",
          resourceType: r.resourceType,
          sourceId: source.id,
          target: r.target,
          targetType: r.targetType,
          type: r.type,
          versionId: this.versionId,
        },
      }),
    );
  }

  /** Take a resource and its relations out of the collection */
  async removeResource(value: string, changes: Changes) {
    // Already gone (a batch run twice): nothing to do
    if (!this.live.some((r) => this.matches(r, value))) return;

    const resource = this.resolve(value);

    if (resource.action === "create") {
      // Never published: drop it outright, relations cascade
      await this.tx.resource.delete({ where: { id: resource.id } });
      this.resources = this.resources.filter((r) => r.id !== resource.id);
    } else {
      await this.tx.resource.update({
        data: { action: "delete" },
        where: { id: resource.id },
      });

      await this.tx.internalRelation.updateMany({
        data: { action: "delete" },
        where: {
          OR: [{ sourceId: resource.id }, { targetId: resource.id }],
          versionId: this.versionId,
        },
      });

      await this.tx.externalRelation.updateMany({
        data: { action: "delete" },
        where: { sourceId: resource.id, versionId: this.versionId },
      });

      resource.action = "delete";
    }

    changes.removed.push(resource.title);
  }
}

const changelogFor = (changes: Changes, isFirst: boolean) => {
  if (isFirst) return "### Added\n\n- First release of the collection";

  const section = (heading: string, lines: string[]) =>
    lines.length
      ? [`### ${heading}`, "", ...lines.map((l) => `- ${l}`), ""]
      : [];

  return [
    ...section("Added", changes.added),
    ...section("Changed", changes.changed),
    ...section("Removed", changes.removed),
  ]
    .join("\n")
    .trim();
};

interface ImportOptions {
  draftOnly: boolean;
}

type ImportResult =
  | { status: "created" | "updated" | "drafted"; id: number; version?: string }
  | { status: "unchanged"; id: number }
  | { status: "skipped"; id: number; reason: string };

const importCollection = async (
  tx: Tx,
  c: BatchCollection,
  existingId: number | undefined,
  options: ImportOptions,
  changes: Changes,
): Promise<ImportResult> => {
  const subject = c.subjectIdentifier
    ? normalizeSubjectIdentifier(c.type, c.subjectIdentifier) || null
    : null;

  // Inside the transaction, so a dry run leaves no workspace behind either
  await ensureGhostWorkspace(tx);

  let collectionId = existingId;
  let isNew = false;

  if (collectionId === undefined) {
    if (c.resources.length === 0) {
      throw new Error("A new collection needs at least one resource");
    }

    const collection = await tx.collection.create({
      data: {
        CollectionAccess: { create: { role: "admin", userId: GHOST_USER_ID } },
        imageUrl: `https://api.dicebear.com/11.x/squircles/svg?seed=${encodeURIComponent(c.title)}`,
        subjectIdentifier: subject?.identifier ?? null,
        subjectIdentifierType: subject?.identifierType ?? null,
        type: c.type,
        workspaceId: GHOST_WORKSPACE_ID,
      },
    });

    await tx.version.create({
      data: {
        name: "Draft",
        changelog: "",
        collectionDescription: c.description,
        collectionId: collection.id,
        collectionTitle: c.title,
      },
    });

    collectionId = collection.id;
    isNew = true;
  }

  let draftVersion = await tx.version.findFirst({
    where: { collectionId, published: false },
  });

  // Published in the app without a new draft yet: open one the way the app does
  if (!draftVersion) {
    await cloneNextDraft(tx, collectionId);

    draftVersion = await tx.version.findFirstOrThrow({
      where: { collectionId, published: false },
    });
  }

  const lastPublished = await tx.version.findFirst({
    orderBy: { publishedOn: "desc" },
    where: { collectionId, published: true },
  });

  const draft = await new Draft(tx, draftVersion.id).load();

  // Changes someone made in the app since the last publish
  const editedFields =
    !isNew && lastPublished
      ? changedMetadata(metadataOf(draftVersion), metadataOf(lastPublished))
      : [];

  const editedInApp =
    !isNew &&
    (!lastPublished || draft.hasResourceChanges || editedFields.length > 0);

  if (editedInApp && !options.draftOnly) {
    return {
      id: collectionId,
      reason:
        "its draft has unpublished changes. Publish or discard them in the app (sign in as the ghost account), or re-run with --draft to add to them",
      status: "skipped",
    };
  }

  // Metadata. Unpublished edits to a field (with --draft) win over the batch
  const batchData = versionData(c);

  const kept = editedFields.filter(
    (field) =>
      field in batchData &&
      !sameJson(
        batchData[field as keyof typeof batchData],
        draftVersion[field as keyof typeof draftVersion],
      ),
  );

  for (const label of metadataLabels(kept)) {
    changes.skipped.push(
      `Kept the draft's unpublished ${label} over the batch's`,
    );
  }

  const data = Object.fromEntries(
    Object.entries(batchData).filter(
      ([field]) => !editedFields.includes(field),
    ),
  ) as Prisma.VersionUpdateInput;

  const metadataChanges = changedMetadata(data, draftVersion);

  if (metadataChanges.length > 0) {
    await tx.version.update({ data, where: { id: draftVersion.id } });

    if (!isNew) {
      changes.changed.push(
        `Updated the ${metadataLabels(metadataChanges).join(", ")}`,
      );
    }
  }

  if (!isNew && c.subjectIdentifier !== undefined) {
    const collection = await tx.collection.findUniqueOrThrow({
      where: { id: collectionId },
    });

    if (
      collection.subjectIdentifier !== (subject?.identifier ?? null) ||
      collection.type !== c.type
    ) {
      await tx.collection.update({
        data: {
          subjectIdentifier: subject?.identifier ?? null,
          subjectIdentifierType: subject?.identifierType ?? null,
          type: c.type,
        },
        where: { id: collectionId },
      });

      changes.changed.push("Updated who the collection is about");
    }
  }

  // Resources, earlier releases before the releases that follow them
  const pending = [...c.resources];

  while (pending.length > 0) {
    const index = pending.findIndex(
      (r) =>
        !r.newVersionOf ||
        !pending.some((other) => refOf(other) === r.newVersionOf),
    );

    if (index === -1) {
      throw new Error("newVersionOf goes round in a circle");
    }

    await draft.upsertResource(pending.splice(index, 1)[0]!, changes);
  }

  for (const r of c.relations) {
    await draft.addRelation(
      draft.resolve(r.source),
      draft.resolve(r.target),
      r.type,
      changes,
    );
  }

  for (const r of c.externalRelations) {
    await draft.addExternalRelation(r);
  }

  for (const r of c.remove) {
    await draft.removeResource(r, changes);
  }

  if (draft.linksAdded > 0 && !isNew) {
    changes.changed.push(
      `Added ${draft.linksAdded} relation(s) between resources and to outside identifiers`,
    );
  }

  const changed =
    isNew ||
    changes.added.length + changes.changed.length + changes.removed.length > 0;

  if (!changed) return { id: collectionId, status: "unchanged" };

  await tx.collection.update({
    data: { updated: new Date() },
    where: { id: collectionId },
  });

  if (options.draftOnly) return { id: collectionId, status: "drafted" };

  const version = await publishDraft(
    tx,
    collectionId,
    c.changelog ?? changelogFor(changes, isNew),
  );

  await cloneNextDraft(tx, collectionId);

  return { id: collectionId, status: isNew ? "created" : "updated", version };
};

/*
 * ---------------------------------------------------------------------------
 * History
 * ---------------------------------------------------------------------------
 */

/** Rewrite history.md from what the curated workspace holds now */
const writeHistory = async (
  prisma: PrismaClient,
  imported: Record<string, LedgerEntry>,
) => {
  const collections = await prisma.collection.findMany({
    include: {
      Version: {
        include: {
          ExternalRelation: true,
          InternalRelation: true,
          Resource: true,
        },
        orderBy: { created: "desc" },
      },
    },
    orderBy: { id: "asc" },
    where: { workspaceId: GHOST_WORKSPACE_ID },
  });

  const lines = [
    "# Curated collections: what is already registered",
    "",
    "Written by `pnpm scripts:curated:import` and `pnpm scripts:curated:history` from the database. Do not edit by hand.",
    "",
    "- To add to a collection, use its `collectionId` and only list what is new.",
    "- Do not propose a resource whose identifier is listed under any collection below unless it belongs in another collection too.",
    "- Point relations at a listed resource by its identifier (identifier@versionLabel when it has one).",
    "",
    `${collections.length} collection(s), ${collections.reduce((n, c) => n + (c.Version[0]?.Resource.filter((r) => r.action !== "delete").length ?? 0), 0)} resource(s).`,
    "",
  ];

  for (const collection of collections) {
    const [latest] = collection.Version;
    const published = collection.Version.find((v) => v.published);

    if (!latest) continue;

    const resources = latest.Resource.filter((r) => r.action !== "delete").sort(
      (a, b) =>
        a.resourceType.localeCompare(b.resourceType) ||
        a.title.localeCompare(b.title),
    );

    const subject = collection.subjectIdentifier
      ? `, about ${collection.subjectIdentifierType} ${collection.subjectIdentifier}`
      : "";

    lines.push(
      `## ${latest.collectionTitle}`,
      "",
      `- collectionId: ${collection.id}`,
      `- type: ${collection.type}${subject}`,
      `- page: /view/c${collection.id}`,
      `- latest published version: ${published ? `${published.name} (${published.publishedOn?.toISOString().slice(0, 10)})` : "none"}`,
      ...(latest.websiteUrl ? [`- website: ${latest.websiteUrl}`] : []),
      ...(latest.keywords.length
        ? [`- keywords: ${latest.keywords.join(", ")}`]
        : []),
      `- ${latest.InternalRelation.filter((r) => r.action !== "delete").length} relation(s) between resources, ${latest.ExternalRelation.filter((r) => r.action !== "delete").length} to outside identifiers`,
      "",
      `> ${latest.collectionDescription.replaceAll("\n", " ")}`,
      "",
      "| Type | Identifier | Version | Title |",
      "| --- | --- | --- | --- |",
      ...resources.map(
        (r) =>
          `| ${r.resourceType}${r.resourceSubType ? ` / ${r.resourceSubType}` : ""} | ${r.identifierType}:${r.identifier} | ${r.versionLabel ?? ""} | ${r.title.replaceAll("|", "\\|")} |`,
      ),
      "",
    );
  }

  const entries = Object.entries(imported).sort(([, a], [, b]) =>
    a.importedAt.localeCompare(b.importedAt),
  );

  if (entries.length > 0) {
    lines.push(
      "## Imported batches",
      "",
      "| Imported | Batch | File | Collections |",
      "| --- | --- | --- | --- |",
      ...entries.map(
        ([name, e]) =>
          `| ${e.importedAt.slice(0, 10)} | ${name} | ${e.file} | ${e.collections.join(", ")} |`,
      ),
      "",
    );
  }

  await writeFile(HISTORY_FILE, `${lines.join("\n").trimEnd()}\n`);

  console.log(`Wrote ${path.relative(process.cwd(), HISTORY_FILE)}`);
};

const writeSchema = async () => {
  const schema = z.toJSONSchema(batchSchema, { io: "input" });

  await writeFile(SCHEMA_FILE, `${JSON.stringify(schema, null, 2)}\n`);

  console.log(`Wrote ${path.relative(process.cwd(), SCHEMA_FILE)}`);
};

/*
 * ---------------------------------------------------------------------------
 * Main
 * ---------------------------------------------------------------------------
 */

const main = async () => {
  const { positionals, values: args } = parseArgs({
    allowPositionals: true,
    options: {
      draft: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      force: { type: "boolean", default: false },
      help: { short: "h", type: "boolean", default: false },
      history: { type: "boolean", default: false },
      schema: { type: "boolean", default: false },
    },
  });

  if (args.help) {
    console.log(
      "Usage: pnpm scripts:curated:import <batch.json>... [--dry-run] [--draft] [--force]\n       pnpm scripts:curated:history\n       pnpm scripts:curated:schema",
    );

    return;
  }

  if (args.schema) {
    await writeSchema();

    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new UsageError("DATABASE_URL is not set");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    const { hostname, pathname } = new URL(process.env.DATABASE_URL);

    console.log(`Database: ${hostname}${pathname}`);

    const ledger = await readLedger();
    const dbKey = databaseKey(process.env.DATABASE_URL);
    const imported = (ledger[dbKey] ??= {});

    if (args.history) {
      await writeHistory(prisma, imported);

      return;
    }

    if (positionals.length === 0) {
      throw new UsageError("Name at least one batch file to import");
    }

    // Check every file before writing anything
    const batches = [];

    for (const file of positionals) {
      batches.push({ ...(await loadBatch(file)), file });
    }

    const counts = { failed: 0, skipped: 0 };

    for (const { batch, file, sha256 } of batches) {
      console.log(`\n${file} (${batch.batch})`);

      const previous = imported[batch.batch];

      if (previous && !args.force) {
        if (previous.sha256 === sha256) {
          console.log(
            `  – already imported on ${previous.importedAt.slice(0, 10)}, skipped (--force imports it again)`,
          );

          continue;
        }

        console.log(
          `  ! changed since it was imported on ${previous.importedAt.slice(0, 10)}: importing it again`,
        );
      }

      const failedBefore = counts.failed;
      const skippedBefore = counts.skipped;
      const collectionIds: number[] = [];

      for (const c of batch.collections) {
        // Match an existing collection by id, or by its current title
        const existing = await prisma.collection.findFirst({
          select: { id: true },
          where: {
            workspaceId: GHOST_WORKSPACE_ID,
            ...(c.collectionId
              ? { id: c.collectionId }
              : {
                  Version: {
                    some: {
                      collectionTitle: { equals: c.title, mode: "insensitive" },
                      published: false,
                    },
                  },
                }),
          },
        });

        if (c.collectionId && !existing) {
          console.log(
            `  ✗ ${c.title}: collection ${c.collectionId} is not in the curated workspace`,
          );
          counts.failed++;

          continue;
        }

        const changes: Changes = {
          added: [],
          changed: [],
          removed: [],
          skipped: [],
        };

        try {
          const result = await prisma
            .$transaction(
              async (tx) => {
                const outcome = await importCollection(
                  tx,
                  c,
                  existing?.id,
                  { draftOnly: args.draft },
                  changes,
                );

                if (args["dry-run"])
                  throw new DryRunRollback(JSON.stringify(outcome));

                return outcome;
              },
              { maxWait: 10_000, timeout: 120_000 },
            )
            .catch((error) => {
              if (error instanceof DryRunRollback) {
                return JSON.parse(error.message) as ImportResult;
              }

              throw error;
            });

          const label = {
            created: `created${"version" in result ? `, published ${result.version}` : ""}`,
            drafted: "changes left in the draft",
            skipped: `skipped: ${"reason" in result ? result.reason : ""}`,
            unchanged: "already up to date",
            updated: `updated, published ${"version" in result ? result.version : ""}`,
          }[result.status];

          console.log(
            `  ${result.status === "skipped" ? "–" : "✓"} #${result.id} ${c.title}: ${label}${args["dry-run"] ? " (dry run)" : ""}`,
          );

          if (result.status === "skipped") counts.skipped++;
          else collectionIds.push(result.id);

          for (const line of changes.added) console.log(`      + ${line}`);
          for (const line of changes.changed) console.log(`      ~ ${line}`);
          for (const line of changes.removed) console.log(`      - ${line}`);
          for (const line of changes.skipped) console.log(`      ! ${line}`);
        } catch (error) {
          counts.failed++;
          console.log(`  ✗ ${c.title}: ${(error as Error).message}`);
        }
      }

      // Only a batch that went in whole counts as imported, so a re-run finishes it
      if (
        !args["dry-run"] &&
        counts.failed === failedBefore &&
        counts.skipped === skippedBefore
      ) {
        const kept = await keepBatchFile(file, sha256);

        if (kept !== path.resolve(file)) {
          console.log(`  Copied to ${path.relative(process.cwd(), kept)}`);
        }

        imported[batch.batch] = {
          collections: collectionIds,
          file: path.relative(process.cwd(), kept),
          importedAt: new Date().toISOString(),
          sha256,
        };

        await writeLedger(ledger);
      }
    }

    if (!args["dry-run"]) await writeHistory(prisma, imported);

    if (counts.failed > 0) {
      console.log(`\n${counts.failed} collection(s) failed`);
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((error) => {
  console.error(
    error instanceof UsageError ? `Error: ${error.message}` : error,
  );
  process.exitCode = 1;
});
