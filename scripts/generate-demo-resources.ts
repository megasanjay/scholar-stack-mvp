/**
 * Ask a local LLM (LM Studio, or any OpenAI-compatible server) to write
 * realistic resource titles and descriptions for every research domain in
 * shared/utils/mockData.ts, and save them to scripts/data/demo-resources.json.
 * seed-demo-collections.ts draws its resource text from that file, so the
 * LLM is only needed when the pool is regenerated, never while seeding.
 *
 *   pnpm scripts:generate:demo-resources
 *   pnpm scripts:generate:demo-resources --model google/gemma-4-26b-a4b-qat --concurrency 4
 *
 * The server comes from LLM_BASE_URL in .env; --url overrides it.
 */
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  DOMAINS,
  MODALITY_SUB_TYPES,
  NOTEBOOK_KINDS,
  type ResearchDomain,
  SOFTWARE_KINDS,
} from "../shared/utils/mockData";
import { isValidResourceSubType } from "../shared/utils/resourceType";

export interface PooledResource {
  project: string;
  resourceType: string;
  resourceSubType?: string;
  title: string;
  description: string;
}

const OUTPUT = path.join(import.meta.dirname, "data", "demo-resources.json");

const MAX_TITLE_LENGTH = 160;
const MIN_DESCRIPTION_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 400;

const { values } = parseArgs({
  options: {
    concurrency: { default: "4", type: "string" },
    count: { default: "1", type: "string" },
    model: { default: "google/gemma-4-26b-a4b-qat", type: "string" },
    url: { default: process.env.LLM_BASE_URL, type: "string" },
  },
});

if (!values.url) {
  console.error(
    "Set LLM_BASE_URL in .env (or pass --url), e.g. http://localhost:1234",
  );
  process.exit(1);
}

const baseUrl = values.url.replace(/\/+$/, "").replace(/\/v1$/, "");
const concurrency = Number(values.concurrency);
/** Multiplies how many items each request asks for */
const scale = Number(values.count);

/** One request: a kind of resource in one domain */
interface Job {
  domain: ResearchDomain;
  resourceType: string;
  resourceSubType?: string;
  count: number;
  brief: string;
}

const domainContext = (d: ResearchDomain) =>
  [
    `Project: ${d.project}`,
    `It studies ${d.topic}.`,
    `Participants or samples: ${d.population}.`,
    `Data collected: ${d.modalities.join("; ")}.`,
    `Analysis tasks: ${d.tasks.join("; ")}.`,
    `Methods: ${d.methods.join("; ")}.`,
    `Findings so far: ${d.findings.join("; ")}.`,
  ].join("\n");

const jobsFor = (domain: ResearchDomain): Job[] => {
  const jobs: Job[] = [];
  const add = (job: Omit<Job, "count" | "domain">, count: number) =>
    jobs.push({
      ...job,
      count: Math.max(1, Math.round(count * scale)),
      domain,
    });

  for (const modality of domain.modalities) {
    add(
      {
        brief: `datasets of ${modality} data released by the project. Each one is a distinct release or subset (a visit wave, a site, a processed or raw level, a derived table), not the whole study.`,
        resourceSubType: MODALITY_SUB_TYPES[modality],
        resourceType: "Dataset",
      },
      3,
    );
  }

  for (const kind of SOFTWARE_KINDS) {
    add(
      {
        brief: `software releases, each ${kind.noun} that does one of the analysis tasks. Give each tool a short, plausible lowercase package name and start the title with it, e.g. "name: what it does".`,
        resourceSubType: kind.subType,
        resourceType: "Software",
      },
      2,
    );
  }

  add(
    {
      brief:
        "peer-reviewed research articles reporting results of the project. Titles should read like real journal article titles.",
      resourceSubType: "ResearchArticle",
      resourceType: "JournalArticle",
    },
    4,
  );
  add(
    {
      brief:
        "systematic reviews or meta-analyses on a topic close to the project.",
      resourceSubType: "SystematicReview",
      resourceType: "JournalArticle",
    },
    2,
  );
  add(
    {
      brief: "narrative review articles on methods relevant to the project.",
      resourceSubType: "ReviewArticle",
      resourceType: "JournalArticle",
    },
    2,
  );
  add(
    {
      brief:
        "short commentaries or perspective pieces written by project members.",
      resourceSubType: "Commentary",
      resourceType: "JournalArticle",
    },
    2,
  );
  add(
    {
      brief:
        "preprints (bioRxiv, medRxiv, arXiv style) that are not yet peer reviewed.",
      resourceType: "Preprint",
    },
    2,
  );
  add(
    {
      brief:
        "working papers shared for comment before submission to a journal.",
      resourceSubType: "WorkingPaper",
      resourceType: "Preprint",
    },
    2,
  );

  for (const kind of NOTEBOOK_KINDS) {
    add(
      {
        brief: `computational notebooks (${kind.description.replace(/^An? /, "")}) that reproduce an analysis, a figure or a tutorial from the project.`,
        resourceSubType: kind.subType,
        resourceType: "ComputationalNotebook",
      },
      2,
    );
  }

  return jobs;
};

const SCHEMA = {
  name: "resources",
  schema: {
    additionalProperties: false,
    properties: {
      items: {
        items: {
          additionalProperties: false,
          properties: {
            title: { type: "string" },
            description: { type: "string" },
          },
          required: ["title", "description"],
          type: "object",
        },
        type: "array",
      },
    },
    required: ["items"],
    type: "object",
  },
  strict: true,
};

const SYSTEM = `You write realistic metadata for research outputs in a demo of a research catalog.
Rules:
- Titles: specific and natural, like real catalog entries. Under ${MAX_TITLE_LENGTH} characters. No quotation marks around them.
- Descriptions: 2 or 3 plain sentences, ${MIN_DESCRIPTION_LENGTH} to 330 characters. Say what it contains or does, and one concrete detail (scope, format, sample size, method, license or how to run it).
- Every item must differ clearly from the others in title and focus.
- Organizations and people are fictional. Do not name real universities, companies or funders.
- No marketing language, no emoji, no markdown.`;

const ask = async (job: Job) => {
  const response = await fetch(`${baseUrl}/v1/chat/completions`, {
    body: JSON.stringify({
      messages: [
        { content: SYSTEM, role: "system" },
        {
          content: `${domainContext(job.domain)}\n\nWrite ${job.count} ${job.brief}\nReturn JSON {"items": [{"title", "description"}]}.`,
          role: "user",
        },
      ],
      model: values.model,
      reasoning_effort: "none",
      response_format: { json_schema: SCHEMA, type: "json_schema" },
      temperature: 0.9,
    }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as {
    choices: { message: { content: string } }[];
  };
  const content = data.choices[0]?.message.content ?? "";
  const json = content.replace(/^```(?:json)?\s*|\s*```$/g, "");

  return (JSON.parse(json) as { items: PooledResource[] }).items;
};

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

const isUsable = (item: { title: string; description: string }) =>
  item.title.length > 0 &&
  item.title.length <= MAX_TITLE_LENGTH &&
  item.description.length >= MIN_DESCRIPTION_LENGTH &&
  item.description.length <= MAX_DESCRIPTION_LENGTH;

const run = async (job: Job): Promise<PooledResource[]> => {
  if (
    job.resourceSubType &&
    !isValidResourceSubType(job.resourceType, job.resourceSubType)
  ) {
    throw new Error(
      `Invalid sub type ${job.resourceSubType} for ${job.resourceType}`,
    );
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const items = (await ask(job))
        .map((item) => ({
          title: clean(item.title),
          description: clean(item.description),
        }))
        .filter(isUsable);

      if (items.length === 0) throw new Error("no usable items");

      return items.map((item) => ({
        project: job.domain.project,
        resourceType: job.resourceType,
        ...(job.resourceSubType && { resourceSubType: job.resourceSubType }),
        ...item,
      }));
    } catch (error) {
      console.warn(
        `  ${job.domain.project} / ${job.resourceSubType ?? job.resourceType}: attempt ${attempt} failed (${(error as Error).message})`,
      );
    }
  }

  return [];
};

const jobs = DOMAINS.flatMap(jobsFor);
const results: PooledResource[][] = Array.from({ length: jobs.length });

console.log(
  `Asking ${values.model} at ${baseUrl} for ${jobs.length} batches, ${concurrency} at a time`,
);

let next = 0;
let done = 0;

await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (next < jobs.length) {
      const index = next++;

      results[index] = await run(jobs[index]!);
      done++;
      process.stdout.write(`\r  ${done}/${jobs.length}`);
    }
  }),
);

process.stdout.write("\n");

// Drop repeated titles, which the seed would show side by side
const seen = new Set<string>();
const pool = results.flat().filter((item) => {
  const key = `${item.project}:${item.title.toLowerCase()}`;

  if (seen.has(key)) return false;
  seen.add(key);

  return true;
});

await mkdir(path.dirname(OUTPUT), { recursive: true });
await writeFile(OUTPUT, `${JSON.stringify(pool, null, 2)}\n`);

console.log(
  `Wrote ${pool.length} resources to ${path.relative(process.cwd(), OUTPUT)}`,
);
