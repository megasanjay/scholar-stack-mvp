/**
 * Sync app/assets/json/prefix.json with the identifiers.org registry.
 *
 *   pnpm scripts:sync:identifiers            # fetch, show changes, write the file
 *   pnpm scripts:sync:identifiers --dry-run  # fetch and show changes only
 *
 * Both modes also write scripts/reports/identifiers-org-issues.md (gitignored):
 * registry entries that look wrong upstream, ready to report to identifiers.org.
 * They also warn when the registry has changed a type whose link we override.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { z } from "zod";
import { IDENTIFIER_LINK_OVERRIDES } from "../shared/utils/identifierLinkOverrides";
import {
  findResourceSubType,
  findResourceType,
} from "../shared/utils/resourceType";
import { EXAMPLE_OVERRIDES } from "./lib/identifier-examples";
import { LABEL_OVERRIDES } from "./lib/identifier-labels";
import { RESOURCE_TYPE_BY_PREFIX } from "./lib/identifier-resource-types";

const RESOLVER_DATASET_URL =
  "https://registry.api.identifiers.org/resolutionApi/getResolverDataset";

const PREFIX_FILE = path.join(
  import.meta.dirname,
  "..",
  "app",
  "assets",
  "json",
  "prefix.json",
);

const ISSUES_FILE = path.join(
  import.meta.dirname,
  "reports",
  "identifiers-org-issues.md",
);

// Identifier types that identifiers.org does not have
const EXTRA_PREFIXES: Prefix[] = [
  {
    deprecated: false,
    label: "URL",
    pattern: "^https?:\\/\\/.*$",
    placeholder: "https://example.com/123",
    resources: [],
    type: RESOURCE_TYPE_BY_PREFIX.get("url") ?? "",
    value: "url",
  },
];

const RegistryResource = z.object({
  deprecated: z.boolean(),
  description: z.string(),
  name: z.string(),
  official: z.boolean(),
  protectedUrls: z.boolean(),
  resourceHomeUrl: z.string(),
  urlPattern: z.string(),
});

const RegistryNamespace = z.object({
  deprecated: z.boolean(),
  name: z.string(),
  namespaceEmbeddedInLui: z.boolean(),
  pattern: z.string(),
  prefix: z.string(),
  resources: z.array(RegistryResource).nullish(),
  sampleId: z.string(),
});

const ResolverDataset = z.object({
  payload: z.object({ namespaces: z.array(RegistryNamespace) }),
});

// Key order here is the key order written to prefix.json
type Resource = {
  name: string;
  deprecated: boolean;
  description: string;
  official: boolean;
  protectedUrls: boolean;
  resourceHomeUrl: string;
  urlPattern: string;
};

type Prefix = {
  deprecated: boolean;
  label: string;
  pattern: string;
  placeholder: string;
  resources: Resource[];
  type: string;
  value: string;
};

// Same order the file has always used, so a sync does not reshuffle it
const byLowercase =
  <T>(key: (item: T) => string) =>
  (a: T, b: T) => {
    const x = key(a).toLowerCase();
    const y = key(b).toLowerCase();

    return x < y ? -1 : x > y ? 1 : 0;
  };

const fetchNamespaces = async () => {
  const response = await fetch(RESOLVER_DATASET_URL, {
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    throw new Error(
      `identifiers.org returned ${response.status} ${response.statusText}`,
    );
  }

  return ResolverDataset.parse(await response.json()).payload.namespaces;
};

const buildPrefixes = (
  namespaces: z.infer<typeof RegistryNamespace>[],
): Prefix[] => {
  const prefixes = namespaces
    // A namespace without resources cannot be resolved to a link
    .filter((ns) => ns.resources?.length)
    .map((ns) => ({
      deprecated: ns.deprecated,
      label: LABEL_OVERRIDES[ns.prefix] ?? ns.name,
      pattern: ns.pattern,
      placeholder: EXAMPLE_OVERRIDES[ns.prefix] ?? ns.sampleId,
      resources: (ns.resources ?? [])
        .map((r) => ({
          name: r.name,
          deprecated: r.deprecated,
          description: r.description,
          official: r.official,
          protectedUrls: r.protectedUrls,
          resourceHomeUrl: r.resourceHomeUrl,
          urlPattern: r.urlPattern,
        }))
        .sort(byLowercase((r) => r.name)),
      // Ours, not the registry's: see lib/identifier-resource-types.ts
      type: RESOURCE_TYPE_BY_PREFIX.get(ns.prefix) ?? "",
      value: ns.prefix,
    }));

  return [...prefixes, ...EXTRA_PREFIXES].sort(byLowercase((p) => p.label));
};

/**
 * Stop on a resource type the app does not have, and point out prefixes that
 * are new to the registry and still need one.
 */
const checkResourceTypes = (prefixes: Prefix[]) => {
  const unknown = prefixes.filter(
    (p) => p.type && !findResourceSubType(p.type) && !findResourceType(p.type),
  );

  if (unknown.length > 0) {
    throw new Error(
      `Unknown resource type in identifier-resource-types.ts: ${unknown
        .map((p) => `${p.type} (${p.value})`)
        .join(", ")}`,
    );
  }

  const unassigned = prefixes.filter(
    (p) => !RESOURCE_TYPE_BY_PREFIX.has(p.value),
  );

  if (unassigned.length > 0) {
    console.warn(
      "\nWarning: add these to scripts/lib/identifier-resource-types.ts. Their type is blank until then.",
    );
    printList("No resource type", unassigned);
  }
};

/** Stop on an example override that its type would not accept. */
const checkExampleOverrides = (prefixes: Prefix[]) => {
  const byValue = new Map(prefixes.map((p) => [p.value, p]));

  for (const [value, example] of Object.entries(EXAMPLE_OVERRIDES)) {
    const prefix = byValue.get(value);

    if (!prefix || !new RegExp(prefix.pattern).test(example)) {
      throw new Error(
        `identifier-examples.ts: ${
          prefix
            ? `"${example}" does not match the pattern of ${value}`
            : `${value} is not in the registry`
        }`,
      );
    }
  }
};

/**
 * Point out link overrides whose registry entry is not what it was when the
 * override was written: identifiers.org may have fixed the link. This compares
 * with the override itself, not prefix.json, so it repeats until reviewed.
 */
const checkLinkOverrides = (prefixes: Prefix[]) => {
  const byValue = new Map(prefixes.map((p) => [p.value, p]));

  const notices = Object.entries(IDENTIFIER_LINK_OVERRIDES).flatMap(
    ([value, { registryUrlPatterns, urlPattern }]) => {
      const prefix = byValue.get(value);

      if (!prefix) {
        return [`  ${value}: no longer in the registry`];
      }

      const before = registryUrlPatterns.toSorted();
      const now = prefix.resources
        .filter((r) => !r.deprecated)
        .map((r) => r.urlPattern)
        .toSorted();

      const lines = [
        ...(prefix.deprecated ? ["    now deprecated"] : []),
        ...(isDeepStrictEqual(before, now)
          ? []
          : [
              `    registry was: ${before.join(", ") || "(none)"}`,
              `    registry now: ${now.join(", ") || "(none)"}`,
            ]),
      ];

      return lines.length > 0
        ? [`  ${value}`, ...lines, `    our override: ${urlPattern}`]
        : [];
    },
  );

  if (notices.length > 0) {
    console.warn(
      "\nWarning: identifiers.org changed types we override. Check whether shared/utils/identifierLinkOverrides.ts still needs them.",
    );
    console.warn(notices.join("\n"));
  } else {
    console.log("No registry changes to the types with a link override");
  }
};

const diffPrefixes = (current: Prefix[], next: Prefix[]) => {
  const currentByValue = new Map(current.map((p) => [p.value, p]));
  const nextValues = new Set(next.map((p) => p.value));

  return {
    added: next.filter((p) => !currentByValue.has(p.value)),
    changed: next.filter((p) => {
      const old = currentByValue.get(p.value);

      return old !== undefined && !isDeepStrictEqual(old, p);
    }),
    removed: current.filter((p) => !nextValues.has(p.value)),
  };
};

const printList = (heading: string, prefixes: Prefix[]) => {
  console.log(`\n${heading} (${prefixes.length})`);

  for (const p of prefixes) {
    console.log(`  ${p.value.padEnd(24)} ${p.label}`);
  }
};

type RegistryIssue = { namespace: Namespace; problem: string };

type Namespace = z.infer<typeof RegistryNamespace>;

/**
 * Registry entries whose own data disagrees: a pattern that is not a valid
 * regex, or a sample ID that does not match the pattern. For namespaces with
 * the prefix embedded in the identifier, the registry lists the sample without
 * that prefix (CHEBI pattern, sample 36927), so that alone is not a problem.
 */
const findRegistryIssues = (namespaces: Namespace[]): RegistryIssue[] =>
  namespaces.flatMap((namespace): RegistryIssue[] => {
    const { namespaceEmbeddedInLui, pattern, prefix, sampleId } = namespace;

    let regex: RegExp;

    try {
      regex = new RegExp(pattern);
    } catch {
      return [
        { namespace, problem: "Pattern is not a valid regular expression" },
      ];
    }

    if (regex.test(sampleId)) {
      return [];
    }

    // The prefix as the pattern spells it, e.g. "VariO" in ^VariO:\d+$
    const patternPrefix = /^\^\(?([\w.]+):/.exec(pattern)?.[1];
    const withPrefix = [patternPrefix, prefix, prefix.toUpperCase()]
      .filter((p) => p !== undefined)
      .some((p) => regex.test(`${p}:${sampleId}`));

    if (namespaceEmbeddedInLui && withPrefix) {
      return [];
    }

    return [{ namespace, problem: "Sample ID does not match the pattern" }];
  });

const writeIssuesReport = async (issues: RegistryIssue[]) => {
  const rows = issues.map(
    ({ namespace: { name, pattern, prefix, sampleId }, problem }) =>
      `| [${prefix}](https://registry.identifiers.org/registry/${prefix}) | ${name} | ${problem} | \`${pattern}\` | \`${sampleId}\` |`,
  );

  const report = [
    "# identifiers.org registry issues",
    "",
    `Found by \`pnpm scripts:sync:identifiers\` on ${new Date().toISOString().slice(0, 10)}.`,
    "",
    issues.length === 0
      ? "No issues found."
      : [
          "| Prefix | Name | Problem | Pattern | Sample ID |",
          "| --- | --- | --- | --- | --- |",
          ...rows,
        ].join("\n"),
    "",
  ].join("\n");

  await mkdir(path.dirname(ISSUES_FILE), { recursive: true });
  await writeFile(ISSUES_FILE, report);
};

const main = async () => {
  const { values: args } = parseArgs({
    options: {
      "dry-run": { short: "n", type: "boolean", default: false },
      help: { short: "h", type: "boolean", default: false },
    },
  });

  if (args.help) {
    console.log("Usage: tsx scripts/sync-identifiers.ts [--dry-run]");

    return;
  }

  const current: Prefix[] = JSON.parse(await readFile(PREFIX_FILE, "utf8"));

  console.log(`Fetching ${RESOLVER_DATASET_URL}`);

  const namespaces = await fetchNamespaces();

  console.log(`Found ${namespaces.length} namespaces`);

  const issues = findRegistryIssues(namespaces);

  await writeIssuesReport(issues);

  console.log(
    `${issues.length} registry issue(s) written to ${path.relative(process.cwd(), ISSUES_FILE)}`,
  );

  const next = buildPrefixes(namespaces);

  checkResourceTypes(next);
  checkExampleOverrides(next);
  checkLinkOverrides(next);

  const { added, changed, removed } = diffPrefixes(current, next);

  printList("Added", added);
  printList("Changed", changed);
  printList("Removed", removed);

  if (removed.length > 0) {
    console.warn(
      "\nWarning: resources already saved with a removed prefix will fail identifier validation.",
    );
  }

  if (added.length + changed.length + removed.length === 0) {
    console.log("\nprefix.json is up to date");

    return;
  }

  if (args["dry-run"]) {
    console.log("\nDry run: prefix.json not written");

    return;
  }

  await writeFile(PREFIX_FILE, `${JSON.stringify(next, null, 2)}\n`);

  console.log(`\nWrote ${next.length} prefixes to ${PREFIX_FILE}`);
};

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
