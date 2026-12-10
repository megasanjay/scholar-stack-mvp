/**
 * Seed the demo database with published collections in every workspace.
 *
 *   pnpm scripts:seed:demo
 *   pnpm scripts:seed:demo --collections 5 --versions 3
 *   pnpm scripts:seed:demo --workspace <workspaceId> --workspace <workspaceId>
 *   pnpm scripts:seed:demo --seed 42      # same content on every run
 *
 * Each collection belongs to its workspace's owner and gets several published
 * versions: resources, relations between them and to outside identifiers,
 * then from one version to the next a few new resources, an edited one, a new
 * release of a dataset or package (IsNewVersionOf) and now and then a removed
 * one. After the last publish it has an open draft cloned from it, the state
 * the app leaves a collection in after publishing.
 *
 * Drafts are written and published the way the API does it
 * (server/api/collections/[collectionid]/publish.post.ts and
 * server/utils/collection/collectionNewVersion.ts), and every draft is checked
 * against the rules of validateCollectionDraftVersion before it is published.
 * Each collection is created in its own transaction, so a failure leaves no
 * half-made collection behind. Existing data is never changed.
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { faker } from "@faker-js/faker";
import { createId } from "@paralleldrive/cuid2";
import { PrismaPg } from "@prisma/adapter-pg";
import calver from "calver";
import RELATION_TYPE_JSON from "../app/assets/json/relation-type.json";
import DEMO_RESOURCES from "./data/demo-resources.json";
import { type Prisma, PrismaClient } from "../shared/generated/client";
import { validateIdentifier } from "../shared/utils/identifier";
import { MAX_DESCRIPTION_LENGTH } from "../shared/utils/limits";
import {
  mockAffiliation,
  mockCollection,
  mockCollectionDetails,
  mockCreator,
  mockIdentifier,
  mockOrganizationCreator,
  mockResource,
  pickDomain,
  type ResearchDomain,
} from "../shared/utils/mockData";
import {
  isValidResourceSubType,
  isValidResourceType,
} from "../shared/utils/resourceType";
import {
  isValidCollectionType,
  isValidRelationType,
} from "../shared/utils/vocabulary";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

type Tx = Prisma.TransactionClient;

type DraftResource = Prisma.ResourceGetPayload<object>;

class UsageError extends Error {}

const pick = <T>(items: readonly T[]): T => faker.helpers.arrayElement(items);

const int = (min: number, max: number) => faker.number.int({ max, min });

const MIRRORS = new Map(
  RELATION_TYPE_JSON.map((type) => [type.value, type.mirror ?? ""]),
);

const VERSION_RELATION_TYPES = new Set([
  "IsNewVersionOf",
  "IsPreviousVersionOf",
  "IsVersionOf",
]);

/*
 * ---------------------------------------------------------------------------
 * Content
 * ---------------------------------------------------------------------------
 */

/** LLM-written titles and descriptions by project, type and sub type (scripts:generate:demo-resources) */
const RESOURCE_POOL = Map.groupBy(
  DEMO_RESOURCES as {
    project: string;
    resourceType: string;
    resourceSubType?: string;
    title: string;
    description: string;
  }[],
  (r) => `${r.project}:${r.resourceType}:${r.resourceSubType ?? ""}`,
);

/**
 * A mock resource whose title and description come from the LLM-written
 * pool when it has one for the same project, type and sub type that this
 * draft does not use yet, and from mockResource's templates otherwise.
 */
const mockPooledResource = (
  domain: ResearchDomain,
  usedTitles: Set<string>,
) => {
  const mock = mockResource(domain);
  const candidates = (
    RESOURCE_POOL.get(
      `${domain.project}:${mock.resourceType}:${mock.resourceSubType ?? ""}`,
    ) ?? []
  ).filter((r) => !usedTitles.has(r.title));

  if (candidates.length === 0) return mock;

  const { title, description } = pick(candidates);

  return { ...mock, title, description };
};

/** "v1.4.2" -> "v1.5.0" */
const nextVersionLabel = (label: string | null) => {
  const [major = 0, minor = 0] = (label ?? "v1.0.0")
    .replace(/^v/, "")
    .split(".")
    .map(Number);

  return `v${major}.${minor + 1}.0`;
};

/** The relation that reads best from one kind of resource to another */
const internalRelationType = (source: string, target: string) => {
  const isPaper = (type: string) =>
    type === "JournalArticle" || type === "Preprint";

  if (source === "ComputationalNotebook") return "Requires";
  if (isPaper(source) && isPaper(target)) return "Cites";
  if (isPaper(source)) return "References";
  if (source === "Dataset" && isPaper(target)) return "IsDescribedBy";
  if (source === "Dataset" && target === "Software") return "IsCompiledBy";
  if (source === "Software" && isPaper(target)) return "IsDocumentedBy";
  if (source === "Software" && target === "Dataset") return "References";

  return "IsSupplementTo";
};

/** An identifier outside the collection and how a resource relates to it */
const mockExternalTarget = () => {
  const { identifier, identifierType } = mockIdentifier();

  if (identifierType === "github") {
    return {
      identifier,
      identifierType,
      resourceType: "Software",
      type: "Requires",
    };
  }

  if (identifierType === "url") {
    return {
      identifier,
      identifierType,
      resourceType: "Other",
      type: "References",
    };
  }

  return pick([
    {
      identifier,
      identifierType,
      resourceType: "JournalArticle",
      type: "IsCitedBy",
    },
    {
      identifier,
      identifierType,
      resourceType: "Dataset",
      type: "IsDerivedFrom",
    },
    {
      identifier,
      identifierType,
      resourceType: "Preprint",
      type: "IsReferencedBy",
    },
  ]);
};

const fit = (text: string) =>
  text.length <= MAX_DESCRIPTION_LENGTH
    ? text
    : `${text.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…`;

/** Title, description, type and metadata of a new collection */
const mockCollectionContent = (
  domain: ResearchDomain,
  workspaceType: string,
) => {
  const type =
    workspaceType === "personal"
      ? pick(["project", "project", "person", "other"])
      : pick(["project", "project", "organization", "other"]);

  const details = mockCollectionDetails(type, domain);

  const people = faker.helpers.multiple(mockCreator, {
    count: { max: 4, min: 1 },
  });

  const creators =
    type === "person" || faker.datatype.boolean(0.7)
      ? people
      : [...people, mockOrganizationCreator()];

  const { description, name } = mockCollection(domain);

  let title = name;
  let collectionDescription = description;

  if (type === "person") {
    const [person] = people;

    title = person!.creatorName;
    collectionDescription = fit(
      `Papers, datasets and software by ${person!.creatorName} (${person!.affiliation}), whose work on the ${domain.project} studies ${domain.topic}.`,
    );
  } else if (type === "organization") {
    title = mockAffiliation();
    collectionDescription = fit(
      `Research outputs from ${title}, including the ${domain.project}, which studies ${domain.topic}.`,
    );
  }

  return {
    title,
    creators,
    description: collectionDescription,
    details,
    type,
  };
};

/*
 * ---------------------------------------------------------------------------
 * Draft editing, the way the API does it
 * ---------------------------------------------------------------------------
 */

const identifierKey = (r: {
  identifier: string;
  identifierType: string;
  versionLabel: string | null;
}) =>
  `${r.identifierType}:${r.identifier.trim().toLowerCase()}:${r.versionLabel?.trim().toLowerCase()}`;

/**
 * Tracks one draft's resources and relations while it is being changed, so
 * new items never repeat an identifier or a relation already in it.
 */
class Draft {
  readonly resources: DraftResource[] = [];
  private readonly identifiers = new Set<string>();
  private readonly titles = new Set<string>();
  private readonly internalPairs = new Set<string>();
  private readonly externalKeys = new Set<string>();

  constructor(
    private readonly tx: Tx,
    readonly versionId: number,
    readonly domain: ResearchDomain,
  ) {}

  /** Load what a cloned draft already holds */
  async load() {
    const version = await this.tx.version.findUniqueOrThrow({
      include: {
        ExternalRelation: true,
        InternalRelation: true,
        Resource: true,
      },
      where: { id: this.versionId },
    });

    for (const resource of version.Resource) {
      this.resources.push(resource);
      this.identifiers.add(identifierKey(resource));
      this.titles.add(resource.title);
    }

    for (const r of version.InternalRelation) {
      this.internalPairs.add([r.sourceId, r.targetId].sort().join(":"));
    }

    for (const r of version.ExternalRelation) {
      this.externalKeys.add(`${r.sourceId}:${r.target}`);
    }

    return this;
  }

  /** Resources other resources may still point at */
  get live() {
    return this.resources.filter((r) => r.action !== "delete");
  }

  /** A new resource on the collection's topic (resources/index.post.ts) */
  async addResource() {
    for (let attempt = 0; attempt < 20; attempt++) {
      const mock = mockPooledResource(this.domain, this.titles);

      if (this.identifiers.has(identifierKey(mock))) continue;

      const id = createId();

      const resource = await this.tx.resource.create({
        data: {
          id,
          title: mock.title,
          action: "create",
          canonicalId: id,
          description: mock.description,
          identifier: mock.identifier,
          identifierType: mock.identifierType,
          resourceSubType: mock.resourceSubType ?? null,
          resourceType: mock.resourceType,
          versionId: this.versionId,
          versionLabel: mock.versionLabel,
        },
      });

      this.resources.push(resource);
      this.identifiers.add(identifierKey(resource));
      this.titles.add(resource.title);

      return resource;
    }

    throw new Error("Could not make a resource with a unique identifier");
  }

  /**
   * A new release of a published resource, related to it with
   * IsNewVersionOf (resources/[resourceid]/new-version.post.ts)
   */
  async addNewRelease(previous: DraftResource) {
    let identifier = "";
    let identifierType = "";

    // Same kind of identifier as the release it follows
    for (let attempt = 0; attempt < 50 && !identifier; attempt++) {
      const mock = mockResource(this.domain);

      if (
        mock.resourceType === previous.resourceType &&
        mock.identifier !== previous.identifier
      ) {
        ({ identifier, identifierType } = mock);
      }
    }

    if (!identifier) return undefined;

    const id = createId();

    const release = await this.tx.resource.create({
      data: {
        id,
        title: previous.title,
        action: "create",
        canonicalId: id,
        description: previous.description,
        identifier,
        identifierType,
        lineageId: previous.canonicalId,
        resourceSubType: previous.resourceSubType,
        resourceType: previous.resourceType,
        versionId: this.versionId,
        versionLabel: nextVersionLabel(previous.versionLabel),
      },
    });

    this.resources.push(release);
    this.identifiers.add(identifierKey(release));

    await this.addInternalRelation(release, previous, "IsNewVersionOf");

    return release;
  }

  /** At most one relation between any two resources, in either direction */
  async addInternalRelation(
    source: DraftResource,
    target: DraftResource,
    type = internalRelationType(source.resourceType, target.resourceType),
  ) {
    const pair = [source.id, target.id].sort().join(":");

    if (source.id === target.id || this.internalPairs.has(pair)) return false;

    // createDraftRelation refuses a relation back to the resource it was cloned from
    if (source.originalResourceId === target.id) return false;

    await this.tx.internalRelation.create({
      data: {
        action: "create",
        resourceType: target.resourceType,
        sourceId: source.id,
        targetId: target.id,
        type,
        versionId: this.versionId,
      },
    });

    this.internalPairs.add(pair);

    return true;
  }

  async addExternalRelation(source: DraftResource) {
    const target = mockExternalTarget();
    const key = `${source.id}:${target.identifier}`;

    if (this.externalKeys.has(key)) return false;

    await this.tx.externalRelation.create({
      data: {
        action: "create",
        resourceType: target.resourceType,
        sourceId: source.id,
        target: target.identifier,
        targetType: target.identifierType,
        type: target.type,
        versionId: this.versionId,
      },
    });

    this.externalKeys.add(key);

    return true;
  }

  /** Relate a resource to a few others in the draft and to the outside */
  async relate(resource: DraftResource, internal: number, external: number) {
    const others = faker.helpers.shuffle(
      this.live.filter((r) => r.id !== resource.id),
    );

    let added = 0;

    for (const other of others) {
      if (added >= internal) break;

      // Point from whichever side reads better, e.g. a paper References a dataset
      const [source, target] = faker.datatype.boolean()
        ? [resource, other]
        : [other, resource];

      if (await this.addInternalRelation(source, target)) added++;
    }

    for (let i = 0; i < external; i++) {
      await this.addExternalRelation(resource);
    }
  }

  /** Edit a resource carried over from the last version (resources/[resourceid]/index.patch.ts) */
  async editResource(resource: DraftResource) {
    const description = `${resource.description} Updated with corrected metadata and a clearer description of how to access the files.`;

    await this.tx.resource.update({
      data: { action: "update", description: description.slice(0, 1000) },
      where: { id: resource.id },
    });

    resource.action = "update";
  }

  /** Mark a resource carried over from the last version for removal */
  async removeResource(resource: DraftResource) {
    await this.tx.resource.update({
      data: { action: "delete" },
      where: { id: resource.id },
    });

    // The relations go with it: mark them too so the draft reads the same as in the app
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
}

/** Fill the first draft of a collection */
const buildFirstVersion = async (draft: Draft) => {
  const count = int(4, 7);

  for (let i = 0; i < count; i++) {
    await draft.addResource();
  }

  for (const resource of draft.live) {
    await draft.relate(resource, int(0, 2), int(0, 1));
  }

  return ["### Added", "", "- First release of the collection"].join("\n");
};

/** Change a draft cloned from the last published version, as a curator would */
const evolveVersion = async (draft: Draft) => {
  const added: string[] = [];
  const changed: string[] = [];
  const removed: string[] = [];

  const carried = draft.live.filter((r) => r.action === "clone");

  // A new release of a dataset or package that has none yet
  const releasedLineages = new Set(draft.resources.map((r) => r.lineageId));
  const releasable = carried.filter(
    (r) =>
      ["Dataset", "Software"].includes(r.resourceType) &&
      !releasedLineages.has(r.canonicalId),
  );

  if (releasable.length > 0 && faker.datatype.boolean(0.8)) {
    const previous = pick(releasable);
    const release = await draft.addNewRelease(previous);

    if (release) {
      added.push(`${release.title} ${release.versionLabel}`);
    }
  }

  for (let i = int(1, 2); i > 0; i--) {
    const resource = await draft.addResource();

    await draft.relate(resource, int(1, 2), int(0, 1));
    added.push(resource.title);
  }

  // Leave the resources a new release points at alone
  const untouched = faker.helpers.shuffle(
    carried.filter(
      (r) =>
        !draft.resources.some((other) => other.lineageId === r.canonicalId),
    ),
  );

  const edited = untouched.pop();

  if (edited) {
    await draft.editResource(edited);
    changed.push(`Updated the description of ${edited.title}`);
  }

  const toRemove = untouched.pop();

  if (toRemove && draft.live.length > 5 && faker.datatype.boolean(0.35)) {
    await draft.removeResource(toRemove);
    removed.push(toRemove.title);
  }

  const section = (heading: string, lines: string[]) =>
    lines.length
      ? [`### ${heading}`, "", ...lines.map((l) => `- ${l}`), ""]
      : [];

  return [
    ...section("Added", added),
    ...section("Changed", changed),
    ...section("Removed", removed),
  ]
    .join("\n")
    .trim();
};

/*
 * ---------------------------------------------------------------------------
 * Validate, publish and clone, the way the API does it
 * ---------------------------------------------------------------------------
 */

/**
 * The checks of server/utils/collection/validateCollectionDraftVersion.ts,
 * plus the per-field checks the API runs when items are created
 */
const validateDraft = async (tx: Tx, versionId: number) => {
  const version = await tx.version.findUniqueOrThrow({
    include: { ExternalRelation: true, InternalRelation: true, Resource: true },
    where: { id: versionId },
  });

  const errors: string[] = [];
  const identifiers = new Set<string>();
  const byId = new Map(version.Resource.map((r) => [r.id, r]));

  for (const r of version.Resource) {
    if (!r.title || !r.identifier || !r.identifierType || !r.resourceType) {
      errors.push(`Resource ${r.id} is missing a required field`);
    }

    if (!isValidResourceType(r.resourceType)) {
      errors.push(`Resource ${r.id} has unknown type ${r.resourceType}`);
    }

    if (
      r.resourceSubType &&
      !isValidResourceSubType(r.resourceType, r.resourceSubType)
    ) {
      errors.push(
        `Resource ${r.id}: sub type ${r.resourceSubType} does not belong to ${r.resourceType}`,
      );
    }

    const identifierError = validateIdentifier(r.identifierType, r.identifier);

    if (identifierError) {
      errors.push(`Resource ${r.id}: ${identifierError} (${r.identifier})`);
    }

    const key = identifierKey(r);

    if (identifiers.has(key)) {
      errors.push(`Resource ${r.id}: identifier is not unique`);
    }

    identifiers.add(key);
  }

  const seen = new Set<string>();

  for (const r of version.InternalRelation) {
    if (!isValidRelationType(r.type)) {
      errors.push(`Relation ${r.id} has unknown type ${r.type}`);
    }

    if (r.sourceId === r.targetId) {
      errors.push(`Relation ${r.id} has the same source and target`);
    }

    const key = `${r.sourceId}:${r.targetId}:${r.type}`;
    const flipped = `${r.targetId}:${r.sourceId}:${r.type}`;

    if (seen.has(key) || seen.has(flipped)) {
      errors.push(`Relation ${r.id} is a duplicate`);
    }

    seen.add(key);
    seen.add(flipped);

    if (
      VERSION_RELATION_TYPES.has(r.type) &&
      (!byId.get(r.sourceId)?.versionLabel ||
        !byId.get(r.targetId)?.versionLabel)
    ) {
      errors.push(`Relation ${r.id} needs a version label on both resources`);
    }

    const mirror = MIRRORS.get(r.type);

    if (
      mirror &&
      version.InternalRelation.some(
        (other) =>
          other.sourceId === r.targetId &&
          other.targetId === r.sourceId &&
          other.type === mirror,
      )
    ) {
      errors.push(`Relation ${r.id} has a mirror relation`);
    }
  }

  seen.clear();

  for (const r of version.ExternalRelation) {
    if (!isValidRelationType(r.type) || !isValidResourceType(r.resourceType)) {
      errors.push(`External relation ${r.id} has an unknown type`);
    }

    const identifierError = validateIdentifier(r.targetType, r.target);

    if (identifierError) {
      errors.push(
        `External relation ${r.id}: ${identifierError} (${r.target})`,
      );
    }

    const key = `${r.sourceId}:${r.target}:${r.type}`;

    if (seen.has(key)) {
      errors.push(`External relation ${r.id} is a duplicate`);
    }

    seen.add(key);

    if (
      VERSION_RELATION_TYPES.has(r.type) &&
      !byId.get(r.sourceId)?.versionLabel
    ) {
      errors.push(
        `External relation ${r.id} needs a version label on its source`,
      );
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Draft version ${versionId} is not valid:\n  ${errors.join("\n  ")}`,
    );
  }
};

/** server/api/collections/[collectionid]/publish.post.ts, without the new draft */
const publishDraft = async (
  tx: Tx,
  collectionId: number,
  changelog: string,
) => {
  const draft = await tx.version.findFirstOrThrow({
    include: { ExternalRelation: true, InternalRelation: true, Resource: true },
    where: { collectionId, published: false },
  });

  await validateDraft(tx, draft.id);

  const lastPublished = await tx.version.findFirst({
    orderBy: { publishedOn: "desc" },
    where: { collectionId, published: true },
  });

  const name = calver.inc(
    "yyyy.ww.minor",
    lastPublished?.name || "",
    "calendar.minor",
  );

  await tx.version.update({
    data: {
      changelog,
      name,
      published: true,
      publishedOn: new Date(),
      views: int(20, 600),
    },
    where: { id: draft.id },
  });

  await tx.resource.deleteMany({
    where: {
      id: {
        in: draft.Resource.filter((r) => r.action === "delete").map(
          (r) => r.id,
        ),
      },
    },
  });

  // Seed a few clicks on the published resources; drafts' clicks are never shown
  for (const resource of draft.Resource.filter((r) => r.action !== "delete")) {
    await tx.resource.update({
      data: { action: null, clicks: int(0, 150), originalResourceId: null },
      where: { id: resource.id },
    });
  }

  await tx.externalRelation.deleteMany({
    where: {
      id: {
        in: draft.ExternalRelation.filter((r) => r.action === "delete").map(
          (r) => r.id,
        ),
      },
    },
  });

  await tx.internalRelation.deleteMany({
    where: {
      id: {
        in: draft.InternalRelation.filter((r) => r.action === "delete").map(
          (r) => r.id,
        ),
      },
    },
  });

  return name;
};

/** server/utils/collection/collectionNewVersion.ts, for a collection whose latest version is published */
const cloneNextDraft = async (tx: Tx, collectionId: number) => {
  const latest = await tx.version.findFirstOrThrow({
    include: { ExternalRelation: true, InternalRelation: true, Resource: true },
    orderBy: { created: "desc" },
    where: { collectionId },
  });

  if (!latest.published) {
    throw new Error(`Collection ${collectionId} already has a draft`);
  }

  const draft = await tx.version.create({
    data: {
      name: "Draft",
      changelog: "",
      collectionId,
      collectionDescription: latest.collectionDescription,
      collectionTitle: latest.collectionTitle,
      creators: latest.creators ?? [],
      endDate: latest.endDate,
      fundingReferences: latest.fundingReferences ?? [],
      keywords: latest.keywords,
      license: latest.license,
      startDate: latest.startDate,
      websiteUrl: latest.websiteUrl,
    },
  });

  const cloneIds = new Map<string, string>();

  await tx.resource.createMany({
    data: latest.Resource.map((r) => {
      const id = createId();

      cloneIds.set(r.id, id);

      return {
        id,
        title: r.title,
        action: "clone",
        canonicalId: r.canonicalId,
        description: r.description,
        identifier: r.identifier,
        identifierType: r.identifierType,
        lineageId: r.lineageId,
        originalResourceId: r.id,
        resourceSubType: r.resourceSubType,
        resourceType: r.resourceType,
        versionId: draft.id,
        versionLabel: r.versionLabel,
      };
    }),
  });

  const cloneOf = (id: string) => {
    const clone = cloneIds.get(id);

    if (!clone) throw new Error(`Resource ${id} was not cloned`);

    return clone;
  };

  await tx.externalRelation.createMany({
    data: latest.ExternalRelation.map((r) => ({
      action: "clone",
      originalRelationId: r.id,
      resourceType: r.resourceType,
      sourceId: cloneOf(r.sourceId),
      target: r.target,
      targetType: r.targetType,
      type: r.type,
      versionId: draft.id,
    })),
  });

  await tx.internalRelation.createMany({
    data: latest.InternalRelation.map((r) => ({
      action: "clone",
      originalRelationId: r.id,
      resourceType: r.resourceType,
      sourceId: cloneOf(r.sourceId),
      targetId: cloneOf(r.targetId),
      type: r.type,
      versionId: draft.id,
    })),
  });

  return draft.id;
};

/*
 * ---------------------------------------------------------------------------
 * Collections
 * ---------------------------------------------------------------------------
 */

const seedCollection = async (
  tx: Tx,
  workspace: { id: string; type: string },
  ownerId: string,
  versions: number,
) => {
  const domain = pickDomain();
  const content = mockCollectionContent(domain, workspace.type);

  if (!isValidCollectionType(content.type)) {
    throw new Error(`Unknown collection type ${content.type}`);
  }

  const subjectIdentifierType =
    content.type === "person"
      ? "orcid"
      : content.type === "organization"
        ? "ror"
        : null;

  const collection = await tx.collection.create({
    data: {
      CollectionAccess: { create: { role: "admin", userId: ownerId } },
      imageUrl: `https://api.dicebear.com/11.x/squircles/svg?seed=${faker.string.alphanumeric(21)}&animation=true`,
      subjectIdentifier: subjectIdentifierType
        ? content.details.subjectIdentifier
        : null,
      subjectIdentifierType,
      type: content.type,
      views: int(50, 2500),
      workspaceId: workspace.id,
    },
  });

  // The first draft, with the metadata the settings page would fill in
  const firstDraft = await tx.version.create({
    data: {
      name: "Draft",
      changelog: "",
      collectionDescription: content.description,
      collectionId: collection.id,
      collectionTitle: content.title,
      creators: content.creators,
      endDate: faker.datatype.boolean(0.7)
        ? new Date(content.details.endDate)
        : null,
      fundingReferences: content.details.fundingReferences,
      keywords: content.details.keywords,
      license: content.details.license,
      startDate: new Date(content.details.startDate),
      websiteUrl: content.details.websiteUrl,
    },
  });

  const names: string[] = [];
  let versionId = firstDraft.id;

  for (let v = 0; v < versions; v++) {
    const draft = await new Draft(tx, versionId, domain).load();

    const changelog =
      v === 0 ? await buildFirstVersion(draft) : await evolveVersion(draft);

    names.push(await publishDraft(tx, collection.id, changelog));

    versionId = await cloneNextDraft(tx, collection.id);
  }

  const resources = await tx.resource.count({ where: { versionId } });

  return { id: collection.id, title: content.title, names, resources };
};

const parsePositiveInt = (name: string, value: string) => {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new UsageError(`--${name} must be a whole number of at least 1`);
  }

  return parsed;
};

const main = async () => {
  const { values: args } = parseArgs({
    options: {
      collections: { short: "c", type: "string", default: "3" },
      help: { short: "h", type: "boolean", default: false },
      seed: { short: "s", type: "string" },
      versions: { short: "v", type: "string", default: "3" },
      workspace: { short: "w", type: "string", multiple: true },
    },
  });

  if (args.help) {
    console.log(
      "Usage: pnpm scripts:seed:demo [--collections 3] [--versions 3] [--workspace <id>]... [--seed <n>]",
    );

    return;
  }

  const perWorkspace = parsePositiveInt("collections", args.collections);
  const versions = parsePositiveInt("versions", args.versions);

  if (args.seed !== undefined) {
    faker.seed(parsePositiveInt("seed", args.seed));
  }

  if (!process.env.DATABASE_URL) {
    throw new UsageError("DATABASE_URL is not set");
  }

  const { hostname, pathname } = new URL(process.env.DATABASE_URL);

  console.log(`Database: ${hostname}${pathname}`);

  const workspaces = await prisma.workspace.findMany({
    include: { WorkspaceMember: { select: { role: true, userId: true } } },
    orderBy: { created: "asc" },
    ...(args.workspace ? { where: { id: { in: args.workspace } } } : {}),
  });

  const missing = (args.workspace ?? []).filter(
    (id) => !workspaces.some((w) => w.id === id),
  );

  if (missing.length > 0) {
    throw new UsageError(`Workspace not found: ${missing.join(", ")}`);
  }

  console.log(
    `Seeding ${perWorkspace} collection(s) with ${versions} published version(s) in ${workspaces.length} workspace(s)\n`,
  );

  let created = 0;

  for (const workspace of workspaces) {
    const roleRank = { admin: 1, member: 2, owner: 0 } as const;
    const [owner] = [...workspace.WorkspaceMember].sort(
      (a, b) => roleRank[a.role] - roleRank[b.role],
    );

    if (!owner) {
      console.log(
        `- ${workspace.title} (${workspace.id}): no members, skipped`,
      );

      continue;
    }

    console.log(`- ${workspace.title} (${workspace.id}, ${workspace.type})`);

    for (let i = 0; i < perWorkspace; i++) {
      const result = await prisma.$transaction(
        (tx) => seedCollection(tx, workspace, owner.userId, versions),
        { maxWait: 10_000, timeout: 120_000 },
      );

      created++;

      console.log(
        `    #${result.id} ${result.title}: ${result.names.join(", ")} (${result.resources} resources in the latest version)`,
      );
    }
  }

  console.log(`\nCreated ${created} collection(s)`);
};

main()
  .catch((error) => {
    console.error(
      error instanceof UsageError ? `Error: ${error.message}` : error,
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
