/**
 * Seed "The Everything Collection" in the ghost account's workspace: one large,
 * made-up research programme for trying the app on a big, varied collection.
 *
 *   pnpm scripts:seed:everything --dry-run      # check it all, write nothing
 *   pnpm scripts:seed:everything
 *   pnpm scripts:seed:everything --samples 600  # more identifier types
 *   pnpm scripts:seed:everything --links 8      # more tightly connected
 *   pnpm scripts:seed:everything --draft        # leave it unpublished
 *
 * It holds every resource type and sub type and uses every relation type:
 *
 * - Six studies, each with the same backbone (protocol, data releases,
 *   software, article, ...), linked to each other and to the programme.
 * - Every sub type twice, in two different studies.
 * - Sample records from the identifiers.org registry, one per identifier type.
 * - Extra relations of every kind woven between all of them, mostly within a
 *   study. These are arbitrary: they are there to make a dense graph.
 *
 * The invented resources use identifiers reserved for testing (DOI prefix
 * 10.5555, ARK 99999, example.org) where a type has them, so they don't point
 * at real work. The output is the same on every run. The title and description
 * give the number of sample records. The script stops if the collection already
 * exists, whatever its sample count.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { createId } from "@paralleldrive/cuid2";
import { PrismaPg } from "@prisma/adapter-pg";
import PREFIX_JSON from "../app/assets/json/prefix.json";
import RELATION_TYPE_JSON from "../app/assets/json/relation-type.json";
import RESOURCE_SUB_TYPE_JSON from "../app/assets/json/resource-sub-type.json";
import RESOURCE_TYPE_JSON from "../app/assets/json/resource-type.json";
import {
  cloneNextDraft,
  publishDraft,
  type Tx,
  validateDraft,
  VERSION_RELATION_TYPES,
} from "./lib/drafts";
import {
  ensureGhostWorkspace,
  GHOST_USER_ID,
  GHOST_WORKSPACE_ID,
} from "../server/utils/user/ghostUser";
import { type Prisma, PrismaClient } from "../shared/generated/client";
import { isHijackedIdentifierType } from "../shared/utils/hijackedIdentifierTypes";
import { exampleIdentifier, isSafeHttpUrl } from "../shared/utils/identifier";
import {
  findResourceSubType,
  isValidResourceType,
} from "../shared/utils/resourceType";

const TITLE = "The Everything Collection";

const collectionTitle = (samples: number) =>
  `${TITLE} (${samples} ${samples === 1 ? "sample" : "samples"})`;

const collectionDescription = (samples: number) =>
  `A made-up research programme for demonstration: six linked studies of a coastal city, with every resource type, every relation type and a wide range of identifiers. The studies, people and results are fictional, and the ${samples} sample ${samples === 1 ? "record is an identifiers.org example" : "records are identifiers.org examples"}.`;

class UsageError extends Error {}

/** Thrown at the end of a --dry-run transaction to undo it */
class DryRunRollback extends Error {}

/*
 * ---------------------------------------------------------------------------
 * Content
 * ---------------------------------------------------------------------------
 */

interface SeedResource {
  id: string;
  title: string;
  description: string;
  identifier: string;
  identifierType: string;
  lineageId: string | null;
  resourceSubType: string | null;
  resourceType: string;
  versionLabel: string | null;
}

interface SeedRelation {
  source: SeedResource;
  target: SeedResource;
  type: string;
}

interface SeedExternalRelation {
  resourceType: string;
  source: SeedResource;
  target: string;
  targetType: string;
  type: string;
}

const STUDIES = [
  {
    name: "Harbour Microbiome",
    slug: "microbiome",
    topic: "microbial life in harbour sediment",
  },
  {
    name: "Tidal Flood Forecasting",
    slug: "flood",
    topic: "street-level tidal flooding",
  },
  {
    name: "Night Shift Sleep",
    slug: "sleep",
    topic: "sleep and heart health in night-shift workers",
  },
  {
    name: "Urban Soundscape",
    slug: "soundscape",
    topic: "noise, birdsong and wellbeing",
  },
  {
    name: "Seagrass Recovery",
    slug: "seagrass",
    topic: "seagrass regrowth after dredging",
  },
  {
    name: "Waterfront Heritage",
    slug: "heritage",
    topic: "the working history of the docks",
  },
];

type Study = (typeof STUDIES)[number];

const hash = (value: string) => createHash("sha1").update(value).digest("hex");

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const doi = (suffix: string) =>
  ["doi", `10.5555/everything.${suffix}`] as const;
const url = (path: string) =>
  ["url", `https://example.org/everything/${path}`] as const;
const github = (repository: string) =>
  ["github", `everything-collection-demo/${repository}`] as const;
const ark = (name: string) => ["ark", `ark:/99999/everything-${name}`] as const;

/** Identifier for a sub type's resource, of a type that suits it */
const identifierFor = (resourceType: string, slug: string) => {
  switch (resourceType) {
    case "Audiovisual":
    case "Event":
    case "InteractiveResource":
    case "Service":
    case "Sound":
      return url(slug);
    case "Image":
    case "PhysicalObject":
      return ark(slug);
    case "ComputationalNotebook":
    case "Software":
      return github(slug);
    case "Project":
      return ["raid", `10.5555/raid.${slug}`] as const;
    default:
      return doi(slug);
  }
};

/** Where and when a resource comes from, to tell similar ones apart */
const SETTINGS = [
  "at Pier Nine",
  "in the old fish market",
  "after the spring storms",
  "along the ferry route",
  "from the winter season",
  "in the northern docks",
  "with local volunteers",
  "below the tide line",
  "during the harbour festival",
  "across twelve neighbourhoods",
  "before the sea wall opened",
];

/** Resources made for each sub type, each in a different study */
const COPIES = 2;

/** Share of the woven relations that stay within a study */
const WITHIN_STUDY = 0.7;

/** Random resources to choose each target from. More spreads relations more evenly */
const CANDIDATES = 4;

/** Small seeded random number generator (mulberry32), so every run is the same */
const createRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;

  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** The same for a relation in either direction */
const pairKey = (a: SeedResource, b: SeedResource) =>
  [a.id, b.id].sort().join(":");

const buildContent = (sampleCount: number, linksPerResource: number) => {
  const resources: SeedResource[] = [];
  const relations: SeedRelation[] = [];
  const externalRelations: SeedExternalRelation[] = [];
  /** The resources of each study, by its index in STUDIES */
  const members: SeedResource[][] = STUDIES.map(() => []);

  /** @param type - a resource type, or "ResourceType/SubType" */
  const add = (
    type: string,
    [identifierType, identifier]: readonly [string, string],
    title: string,
    description: string,
    versionLabel: string | null = null,
  ) => {
    const [resourceType, resourceSubType = null] = type.split("/") as [
      string,
      string?,
    ];

    const resource: SeedResource = {
      id: createId(),
      title,
      description,
      identifier,
      identifierType,
      lineageId: null,
      resourceSubType,
      resourceType,
      versionLabel,
    };

    resources.push(resource);

    return resource;
  };

  const related = new Set<string>();
  /** How many relations each resource has, by its id */
  const degrees = new Map<string, number>();
  const degree = (resource: SeedResource) => degrees.get(resource.id) ?? 0;

  const relate = (source: SeedResource, type: string, target: SeedResource) => {
    relations.push({ source, target, type });
    related.add(pairKey(source, target));
    degrees.set(source.id, degree(source) + 1);
    degrees.set(target.id, degree(target) + 1);
  };

  /** The candidate with the fewest relations that source can still relate to */
  const leastRelated = (source: SeedResource, candidates: SeedResource[]) =>
    candidates
      .filter((c) => c !== source && !related.has(pairKey(source, c)))
      .sort((a, b) => degree(a) - degree(b))[0];

  const random = createRandom(42);
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)]!;

  /** A few random candidates, to choose the least related from */
  const draw = (items: SeedResource[]) =>
    Array.from({ length: CANDIDATES }, () => pick(items));

  const relateOut = (
    source: SeedResource,
    type: string,
    [targetType, target]: readonly [string, string],
    resourceType: string,
  ) =>
    externalRelations.push({ resourceType, source, target, targetType, type });

  const programme = add(
    "Project",
    ["raid", "10.5555/raid.everything"],
    "Everything Programme",
    "Umbrella project for six studies of one coastal city: its water, its people and its past.",
  );

  const journal = add(
    "Journal",
    url("journal"),
    "Journal of Everything Studies",
    "Open access journal that publishes the programme's articles.",
  );

  const schema = add(
    "Standard/MetadataSchema",
    doi("metadata-schema"),
    "Everything Metadata Schema",
    "The fields every dataset in the programme is described with.",
  );

  relate(schema, "IsPartOf", programme);

  const addBackbone = (study: Study, index: number) => {
    const { name, slug, topic } = study;

    const first = resources.length;

    const project = add(
      "Project",
      ["raid", `10.5555/raid.${slug}`],
      `${name} Study`,
      `Three-year study of ${topic}.`,
    );
    const plan = add(
      "OutputManagementPlan/DataManagementPlan",
      doi(`${slug}.dmp`),
      `${name} Data Management Plan`,
      `How data on ${topic} is collected, stored and shared.`,
    );
    const registration = add(
      "StudyRegistration/ObservationalStudy",
      // Only the sleep study would be in a trial registry. NCT99999999 isn't assigned
      slug === "sleep"
        ? ["clinicaltrials", "NCT99999999"]
        : doi(`${slug}.registration`),
      `${name} Study Registration`,
      `Hypotheses and planned analyses for the study of ${topic}.`,
    );
    const protocol = add(
      "Text/Protocol",
      doi(`${slug}.protocol`),
      `${name} Field Protocol`,
      `Step-by-step methods for collecting data on ${topic}.`,
    );
    const instrument = add(
      "Instrument/Sensor",
      doi(`${slug}.instrument`),
      `${name} Sensor Array`,
      "Twelve calibrated sensors, read every ten minutes.",
    );
    const sample = add(
      "PhysicalObject/Sample",
      ["igsn", `XXEVERYTHING${index + 1}`],
      `${name} Reference Sample`,
      "Archived sample used to check measurements between field seasons.",
    );
    const raw1 = add(
      "Dataset/ObservationalData",
      doi(`${slug}.data.v1`),
      `${name} Observations`,
      `First season of raw observations of ${topic}.`,
      "v1.0",
    );
    const raw2 = add(
      "Dataset/ObservationalData",
      doi(`${slug}.data.v2`),
      `${name} Observations`,
      `Two seasons of raw observations of ${topic}, with corrected timestamps.`,
      "v2.0",
    );
    const clean = add(
      "Dataset",
      ark(`${slug}-analysis-ready`),
      `${name} Analysis-Ready Data`,
      "Quality-controlled data behind the figures in the article.",
    );
    const toolkit = add(
      "Software/Library",
      github(`${slug}-toolkit`),
      `${slug}-toolkit`,
      `Python library for cleaning and modelling data on ${topic}.`,
      "latest",
    );
    const release1 = add(
      "Software/Library",
      doi(`${slug}.toolkit.v1`),
      `${slug}-toolkit release`,
      "First public release of the toolkit.",
      "v1.0.0",
    );
    const release2 = add(
      "Software/Library",
      doi(`${slug}.toolkit.v2`),
      `${slug}-toolkit release`,
      "Adds streaming input and a command line interface.",
      "v2.0.0",
    );
    const archive = add(
      "Software",
      ["swh", `swh:1:rev:${hash(`${slug}-toolkit-v2`)}`],
      `${slug}-toolkit source archive`,
      "Archived copy of the source code for release v2.0.0.",
      "v2.0.0",
    );
    const workflow = add(
      "Workflow/DataWorkflow",
      ["gitlab", `everything-collection-demo/${slug}-pipeline`],
      `${name} Processing Pipeline`,
      "Turns raw observations into analysis-ready data.",
    );
    const notebook = add(
      "ComputationalNotebook/JupyterNotebook",
      github(`${slug}-notebooks`),
      `${name} Analysis Notebook`,
      "Reproduces every figure and table in the article.",
    );
    const figure = add(
      "Image/Figure",
      ark(`${slug}-figure-1`),
      `${name} Figure 1`,
      `Summary of the main findings on ${topic}.`,
    );
    const model = add(
      "Model/StatisticalModel",
      doi(`${slug}.model`),
      `${name} Forecast Model`,
      "Hierarchical model fitted to the analysis-ready data.",
    );
    const preprint = add(
      "Preprint",
      doi(`${slug}.preprint`),
      `What two seasons reveal about ${topic} (preprint)`,
      "Version submitted for peer review.",
    );
    const article = add(
      "JournalArticle/ResearchArticle",
      doi(`${slug}.article`),
      `What two seasons reveal about ${topic}`,
      `Main findings of the ${name} Study.`,
    );
    const review = add(
      "PeerReview/JournalReview",
      doi(`${slug}.review`),
      `Open review of the ${name} article`,
      "Signed referee report, published with the article.",
    );
    const poster = add(
      "Poster",
      doi(`${slug}.poster`),
      `${name}: first results`,
      "Presented at the programme's annual meeting.",
    );
    const thesis = add(
      "Dissertation/PhDThesis",
      url(`theses/${slug}`),
      `Essays on ${topic}`,
      `Doctoral thesis built on the ${name} Study.`,
    );

    raw2.lineageId = raw1.id;
    release2.lineageId = release1.id;

    relate(project, "IsPartOf", programme);
    relate(plan, "Describes", project);
    relate(registration, "IsReferencedBy", article);
    relate(protocol, "IsRequiredBy", raw1);
    relate(protocol, "IsPartOf", project);
    relate(instrument, "IsSourceOf", raw1);
    relate(instrument, "IsSourceOf", raw2);
    relate(sample, "IsSourceOf", raw1);
    relate(raw2, "IsNewVersionOf", raw1);
    relate(raw2, "HasMetadata", schema);
    relate(schema, "IsMetadataFor", clean);
    relate(clean, "IsDerivedFrom", raw2);
    relate(clean, "IsCompiledBy", workflow);
    relate(release1, "IsPreviousVersionOf", release2);
    relate(release1, "IsVersionOf", toolkit);
    relate(toolkit, "HasVersion", release2);
    relate(archive, "IsIdenticalTo", release2);
    relate(workflow, "Requires", toolkit);
    relate(notebook, "References", clean);
    relate(notebook, "Requires", toolkit);
    relate(notebook, "Compiles", figure);
    relate(figure, "IsPartOf", article);
    relate(model, "IsDerivedFrom", clean);
    relate(model, "IsSupplementTo", article);
    relate(article, "IsSupplementedBy", clean);
    relate(article, "IsVariantFormOf", preprint);
    relate(article, "IsReviewedBy", review);
    relate(article, "Cites", release2);
    relate(article, "IsPublishedIn", journal);
    relate(poster, "IsOriginalFormOf", preprint);
    relate(thesis, "Continues", article);

    relateOut(project, "References", ["ror", "03yrm5c26"], "Other");
    relateOut(thesis, "References", ["orcid", "0000-0002-1825-0097"], "Other");
    relateOut(article, "Cites", doi(`${slug}.prior-work`), "JournalArticle");
    relateOut(toolkit, "Requires", ["pypi", "numpy"], "Software");

    members[index]!.push(...resources.slice(first));

    return { article, clean, project, raw2, toolkit };
  };

  const backbones = STUDIES.map(addBackbone);

  // Each study builds on the one before it
  backbones.forEach((current, i) => {
    const previous = backbones[i - 1];

    if (!previous) return;

    relate(previous.project, "IsContinuedBy", current.project);
    relate(previous.article, "IsCitedBy", current.article);
    relate(previous.clean, "IsReferencedBy", current.article);
  });

  type Backbone = (typeof backbones)[number];

  /**
   * How a sub type's resource relates to its study, by resource type. The target
   * stands for any resource of its type in the study, so no single one is a hub
   */
  const LINKS: Record<string, [type: string, target: keyof Backbone][]> = {
    Audiovisual: [
      ["Describes", "project"],
      ["References", "article"],
    ],
    Award: [["IsRequiredBy", "project"]],
    Book: [
      ["Documents", "project"],
      ["Cites", "article"],
    ],
    BookChapter: [
      ["Cites", "article"],
      ["References", "clean"],
    ],
    ComputationalNotebook: [
      ["IsDerivedFrom", "clean"],
      ["Requires", "toolkit"],
    ],
    ConferencePaper: [
      ["Describes", "toolkit"],
      ["Cites", "article"],
    ],
    DataPaper: [
      ["Describes", "raw2"],
      ["IsCitedBy", "article"],
    ],
    Dataset: [
      ["IsPartOf", "project"],
      ["IsSupplementTo", "article"],
    ],
    Dissertation: [
      ["Cites", "article"],
      ["References", "raw2"],
    ],
    Event: [["IsPartOf", "project"]],
    Image: [["IsDerivedFrom", "clean"]],
    Instrument: [
      ["IsSourceOf", "raw2"],
      ["IsDescribedBy", "article"],
    ],
    InteractiveResource: [
      ["IsDerivedFrom", "clean"],
      ["Requires", "toolkit"],
    ],
    JournalArticle: [
      ["Cites", "article"],
      ["References", "raw2"],
    ],
    Model: [
      ["IsDerivedFrom", "clean"],
      ["IsDescribedBy", "article"],
    ],
    OutputManagementPlan: [["Documents", "toolkit"]],
    PeerReview: [["Reviews", "project"]],
    PhysicalObject: [["IsSourceOf", "raw2"]],
    Preprint: [["Cites", "article"]],
    Presentation: [["Describes", "article"]],
    Report: [
      ["IsDocumentedBy", "article"],
      ["Describes", "project"],
    ],
    Service: [
      ["Requires", "toolkit"],
      ["References", "clean"],
    ],
    Software: [
      ["Requires", "toolkit"],
      ["IsDocumentedBy", "article"],
    ],
    Sound: [["IsPartOf", "project"]],
    Standard: [["IsRequiredBy", "clean"]],
    StudyRegistration: [["Describes", "project"]],
    Text: [["Documents", "project"]],
    Workflow: [
      ["IsSourceOf", "clean"],
      ["Requires", "toolkit"],
    ],
  };

  // Every sub type, and every type that has none
  const kinds = [
    ...RESOURCE_SUB_TYPE_JSON.map((s) => ({
      label: s.label,
      type: s.parentType,
      path: `${s.parentType}/${s.value}`,
    })),
    ...RESOURCE_TYPE_JSON.filter(
      (t) => !RESOURCE_SUB_TYPE_JSON.some((s) => s.parentType === t.value),
    ).map((t) => ({ label: t.label, type: t.value, path: t.value })),
  ];

  const byKind = new Map<string, SeedResource>();
  const made: { resource: SeedResource; studyIndex: number }[] = [];

  for (let copy = 0; copy < COPIES; copy++) {
    kinds.forEach(({ label, path, type }, i) => {
      const studyIndex = (i + copy) % STUDIES.length;
      const study = STUDIES[studyIndex]!;
      const setting = SETTINGS[(i + copy) % SETTINGS.length]!;

      const resource = add(
        path,
        identifierFor(type, `${study.slug}-${slugify(label)}`),
        `${study.name}: ${label} ${setting}`,
        `${label} on ${study.topic}, made ${setting} by the ${study.name} Study.`,
      );

      byKind.set(path, resource);
      members[studyIndex]!.push(resource);
      made.push({ resource, studyIndex });
    });
  }

  // Once they all exist, so they can relate to each other
  for (const { resource, studyIndex } of made) {
    for (const [relationType, key] of LINKS[resource.resourceType] ?? [
      ["IsPartOf", "project"] as const,
    ]) {
      const { resourceType } = backbones[studyIndex]![key];
      const target = leastRelated(
        resource,
        members[studyIndex]!.filter((r) => r.resourceType === resourceType),
      );

      if (target) relate(resource, relationType, target);
    }
  }

  const kind = (path: string) => {
    const resource = byKind.get(path);

    if (!resource) throw new Error(`No resource of type ${path}`);

    return resource;
  };

  // The remaining relation types, between resources they make sense for
  relate(programme, "HasPart", kind("Collection"));
  relate(
    kind("Report/FinalReport"),
    "Obsoletes",
    kind("Report/ProgressReport"),
  );
  relate(
    kind("Report/WhitePaper"),
    "IsObsoletedBy",
    kind("Report/PolicyBrief"),
  );

  /*
   * Registry samples: the example record of one identifier type after another,
   * taking a turn from each kind of resource so the mix stays wide
   */
  const used = new Set(resources.map((r) => r.identifierType));
  const groups = new Map<string, typeof PREFIX_JSON>();

  for (const prefix of PREFIX_JSON) {
    if (
      prefix.deprecated ||
      prefix.value === "url" ||
      used.has(prefix.value) ||
      isHijackedIdentifierType(prefix.value)
    ) {
      continue;
    }

    groups.set(prefix.type, [...(groups.get(prefix.type) ?? []), prefix]);
  }

  const queue: typeof PREFIX_JSON = [];
  const longest = Math.max(...[...groups.values()].map((g) => g.length));

  for (let i = 0; i < longest; i++) {
    for (const group of groups.values()) {
      if (group[i]) queue.push(group[i]!);
    }
  }

  let samples = 0;

  for (const prefix of queue) {
    if (samples >= sampleCount) break;

    const identifier = exampleIdentifier(prefix.value);

    if (!identifier) continue;

    // prefix.type is a sub type, a resource type, or "" when it could be anything
    const parent = findResourceSubType(prefix.type)?.parentType;
    const type = parent
      ? `${parent}/${prefix.type}`
      : isValidResourceType(prefix.type)
        ? prefix.type
        : "Other";

    const sample = add(
      type,
      [prefix.value, identifier],
      `${prefix.label}: ${identifier}`,
      `Example record for ${prefix.label} from the identifiers.org registry.`,
    );

    const studyIndex = samples % backbones.length;
    const study = members[studyIndex]!;
    const source = leastRelated(sample, draw(study));

    if (source) relate(source, "References", sample);

    study.push(sample);

    const home = prefix.resources.find((r) => !r.deprecated)?.resourceHomeUrl;

    // A few are ftp:// links, which the app does not accept
    if (isSafeHttpUrl(home)) {
      relateOut(sample, "IsPartOf", ["url", home], "Service");
    }

    samples++;
  }

  /*
   * Weave: give every resource more relations, to its own study or another,
   * favouring targets that have few so far.
   * Version relations are left out, since they need version labels
   */
  const weaveTypes = RELATION_TYPE_JSON.map((t) => t.value).filter(
    (type) => type !== "HasVersion" && !VERSION_RELATION_TYPES.has(type),
  );

  for (const study of members) {
    for (const source of study) {
      for (let i = 0; i < linksPerResource; i++) {
        const pool = random() < WITHIN_STUDY ? study : resources;
        const target = leastRelated(source, draw(pool));

        if (target) relate(source, pick(weaveTypes), target);
      }
    }
  }

  return { externalRelations, relations, resources, samples };
};

type Content = ReturnType<typeof buildContent>;

/** Fail if a vocabulary gained a type this script doesn't cover */
const checkCoverage = ({ relations, resources }: Content) => {
  const relationTypes = new Set(relations.map((r) => r.type));
  const resourceTypes = new Set(resources.map((r) => r.resourceType));
  const subTypes = new Set(resources.map((r) => r.resourceSubType));

  const missing = [
    ...RELATION_TYPE_JSON.filter((t) => !relationTypes.has(t.value)),
    ...RESOURCE_TYPE_JSON.filter((t) => !resourceTypes.has(t.value)),
    ...RESOURCE_SUB_TYPE_JSON.filter((t) => !subTypes.has(t.value)),
  ].map((t) => t.value);

  if (missing.length > 0) {
    throw new Error(`Nothing uses these types: ${missing.join(", ")}`);
  }

  // The app allows one relation between two resources, in either direction
  const pairs = new Set<string>();

  for (const { source, target, type } of relations) {
    const pair = pairKey(source, target);

    if (pairs.has(pair)) {
      throw new Error(
        `${source.title} ${type} ${target.title}: they are already related`,
      );
    }

    pairs.add(pair);
  }
};

/*
 * ---------------------------------------------------------------------------
 * Database
 * ---------------------------------------------------------------------------
 */

const person = (
  creatorIndex: number,
  givenName: string,
  familyName: string,
  affiliation: string,
) => ({
  affiliation,
  creatorIndex,
  creatorName: `${familyName}, ${givenName}`,
  familyName,
  givenName,
  identifier: "",
  identifierType: "",
  nameType: "Personal",
});

const VERSION_METADATA = {
  creators: [
    person(0, "Marisol", "Quayle", "Example Coastal University"),
    person(1, "Tobias", "Fenwright", "Example Coastal University"),
    person(2, "Ines", "Harrowgate", "Example Harbour Museum"),
  ],
  endDate: new Date("2026-06-30T00:00:00.000Z"),
  fundingReferences: [
    {
      awardNumber: "EVERYTHING-001",
      awardTitle: "Everything Programme",
      funderIdentifier: "",
      funderIdentifierType: "",
      funderName: "Example Research Council",
    },
  ],
  keywords: [
    "demonstration",
    "coastal city",
    "interdisciplinary",
    "open science",
  ],
  license: "CC0-1.0",
  startDate: new Date("2023-07-01T00:00:00.000Z"),
  type: "project",
  websiteUrl: "https://example.org/everything",
} satisfies Partial<Prisma.VersionUncheckedCreateInput>;

const seed = async (tx: Tx, content: Content, draftOnly: boolean) => {
  await ensureGhostWorkspace(tx);

  const existing = await tx.collection.findFirst({
    select: { id: true },
    where: {
      Version: {
        // Matches any sample count
        some: { collectionTitle: { mode: "insensitive", startsWith: TITLE } },
      },
      workspaceId: GHOST_WORKSPACE_ID,
    },
  });

  if (existing) {
    throw new UsageError(
      `"${TITLE}" already exists in the ghost workspace (#${existing.id}). Delete it first to seed it again`,
    );
  }

  const collection = await tx.collection.create({
    data: {
      CollectionAccess: { create: { role: "admin", userId: GHOST_USER_ID } },
      workspaceId: GHOST_WORKSPACE_ID,
    },
  });

  const { id: versionId } = await tx.version.create({
    data: {
      ...VERSION_METADATA,
      name: "Draft",
      collectionDescription: collectionDescription(content.samples),
      collectionId: collection.id,
      collectionTitle: collectionTitle(content.samples),
    },
  });

  await tx.resource.createMany({
    data: content.resources.map((r) => ({
      ...r,
      action: "create",
      canonicalId: r.id,
      versionId,
    })),
  });

  await tx.internalRelation.createMany({
    data: content.relations.map(({ source, target, type }) => ({
      action: "create",
      resourceType: target.resourceType,
      sourceId: source.id,
      targetId: target.id,
      type,
      versionId,
    })),
  });

  await tx.externalRelation.createMany({
    data: content.externalRelations.map(({ source, ...r }) => ({
      ...r,
      action: "create",
      sourceId: source.id,
      versionId,
    })),
  });

  if (draftOnly) {
    await validateDraft(tx, versionId);

    return { id: collection.id, version: "draft" };
  }

  const version = await publishDraft(
    tx,
    collection.id,
    "### Added\n\n- First release of the collection",
  );

  await cloneNextDraft(tx, collection.id);

  return { id: collection.id, version };
};

const parseCount = (name: string, value: string) => {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new UsageError(`--${name} must be a whole number of at least 0`);
  }

  return parsed;
};

const main = async () => {
  const { values: args } = parseArgs({
    options: {
      draft: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      help: { short: "h", type: "boolean", default: false },
      links: { type: "string", default: "4" },
      samples: { type: "string", default: "300" },
    },
  });

  if (args.help) {
    console.log(
      "Usage: pnpm scripts:seed:everything [--samples 300] [--links 4] [--draft] [--dry-run]",
    );

    return;
  }

  const sampleCount = parseCount("samples", args.samples);
  const linksPerResource = parseCount("links", args.links);

  if (!process.env.DATABASE_URL) {
    throw new UsageError("DATABASE_URL is not set");
  }

  const content = buildContent(sampleCount, linksPerResource);

  checkCoverage(content);

  const { hostname, pathname } = new URL(process.env.DATABASE_URL);
  const count = (items: string[]) => new Set(items).size;

  console.log(`Database: ${hostname}${pathname}`);
  console.log(
    `${content.resources.length} resources (${count(content.resources.map((r) => r.resourceType))} types, ${count(content.resources.map((r) => r.identifierType))} identifier types)`,
  );
  console.log(
    `${content.relations.length} relations between resources (${count(content.relations.map((r) => r.type))} types), ${content.externalRelations.length} to outside identifiers`,
  );

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const outcome = await seed(tx, content, args.draft);

        if (args["dry-run"]) throw new DryRunRollback();

        return outcome;
      },
      { maxWait: 10_000, timeout: 120_000 },
    );

    console.log(
      `\nCreated #${result.id} ${collectionTitle(content.samples)} (${result.version}) in /workspaces/${GHOST_WORKSPACE_ID}`,
    );
  } catch (error) {
    if (!(error instanceof DryRunRollback)) throw error;

    console.log("\nDry run: everything is valid, nothing was written");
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
