<script setup lang="ts">
import { useElementVisibility } from "@vueuse/core";

definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Show everything behind your work",
  description:
    "Bring the papers, data, code and sources behind your work into one collection, show how they relate, and publish versions others can cite. Built for research, open to everyone.",
});

const { loggedIn } = useUserSession();

const heroLinks = computed(() => [
  {
    label: loggedIn.value ? "Go to dashboard" : "Create a collection",
    to: "/dashboard",
    size: "xl" as const,
    trailingIcon: "i-lucide-arrow-right",
  },
  {
    label: "Browse the catalog",
    to: "/view",
    size: "xl" as const,
    color: "neutral" as const,
    variant: "subtle" as const,
    icon: "i-lucide-library",
  },
]);

const problems = [
  {
    title: "The parts are scattered",
    description:
      "The paper is with a journal, the data in a repository and the code on GitHub. Finding one doesn't mean finding the rest.",
    icon: "i-lucide-unlink",
  },
  {
    title: "Links don't explain themselves",
    description:
      "A list of links doesn't say which dataset a paper used, or which source backs a claim.",
    icon: "i-lucide-circle-help",
  },
  {
    title: "Work keeps changing",
    description:
      "Data gets corrected, software gets new releases and books get new editions. Readers need to know what belonged together at the time.",
    icon: "i-lucide-refresh-cw",
  },
];

// A few of the active types in app/assets/json/prefix.json, with its labels and
// example identifiers. IdentifierTypeMarquee goes through the rest
const identifierExamples = [
  { label: "DOI", example: "10.1038/nbt1156", icon: "i-lucide-fingerprint" },
  { label: "URL", example: "https://example.com/123", icon: "i-lucide-link" },
  {
    label: "ISBN",
    resourceType: "Book",
    example: "9781584885658",
    icon: "i-lucide-book-open",
  },
  {
    label: "ISSN",
    resourceType: "Journal",
    example: "0745-4570",
    icon: "i-lucide-newspaper",
  },
  {
    label: "Gene Expression Omnibus (GEO)",
    resourceType: "Dataset",
    example: "GDS1234",
    icon: "i-lucide-database",
  },
  {
    label: "GitHub",
    resourceType: "Software",
    example: "identifiers-org/registry",
    icon: "i-lucide-code",
  },
  {
    label: "Protein Data Bank (PDB)",
    resourceType: "Dataset",
    example: "2gc4",
    icon: "i-lucide-flask-conical",
  },
  {
    label: "arXiv",
    resourceType: "Preprint",
    example: "0807.4956v1",
    icon: "i-lucide-file-text",
  },
  {
    label: "ClinicalTrials.gov (NCT)",
    resourceType: "StudyRegistration",
    example: "NCT00222573",
    icon: "i-lucide-clipboard-list",
  },
  {
    label: "UniProt Knowledgebase (UniProtKB)",
    resourceType: "Dataset",
    example: "P0DP23",
    icon: "i-lucide-flask-conical",
  },
  {
    label: "ORCID",
    resourceType: "Other",
    example: "0000-0002-5355-2576",
    icon: "i-lucide-user",
  },
  {
    label: "Sequence Read Archive (SRA)",
    resourceType: "Dataset",
    example: "SRX000007",
    icon: "i-lucide-database",
  },
  {
    label: "PyPI",
    resourceType: "Software",
    example: "numpy",
    icon: "i-lucide-code",
  },
  {
    label: "PubMed (PMID)",
    resourceType: "JournalArticle",
    example: "16333295",
    icon: "i-lucide-file-text",
  },
  {
    label: "Research Resource Identifier (RRID)",
    example: "AB_262044",
    icon: "i-lucide-flask-conical",
  },
  {
    label: "DANDI Archive",
    resourceType: "Dataset",
    example: "000017",
    icon: "i-lucide-database",
  },
  {
    label: "Electron Microscopy Data Bank (EMDB)",
    resourceType: "Dataset",
    example: "EMD-1001",
    icon: "i-lucide-database",
  },
  {
    label: "Software Heritage (SWHID)",
    resourceType: "Software",
    example: "1:rev:309cf2674ee7a0749978cf8265ab91a60aea0f7d",
    icon: "i-lucide-archive",
  },
  {
    label: "Database of Genotypes and Phenotypes (dbGaP)",
    resourceType: "Dataset",
    example: "phs000768.v2.p1",
    icon: "i-lucide-database",
  },
  {
    label: "ROR",
    resourceType: "Other",
    example: "03yrm5c26",
    icon: "i-lucide-building-2",
  },
  {
    label: "BioProject",
    resourceType: "Project",
    example: "PRJDB3",
    icon: "i-lucide-folder-kanban",
  },
  {
    label: "PubMed Central (PMCID)",
    resourceType: "JournalArticle",
    example: "PMC3084216",
    icon: "i-lucide-file-text",
  },
  {
    label: "Addgene Plasmid Repository",
    resourceType: "PhysicalObject",
    example: "50943",
    icon: "i-lucide-flask-conical",
  },
  {
    label: "PRIDE Project",
    resourceType: "Dataset",
    example: "PXD000440",
    icon: "i-lucide-database",
  },
  {
    label: "International Generic Sample Number (IGSN)",
    resourceType: "PhysicalObject",
    example: "AU124",
    icon: "i-lucide-test-tube",
  },
  { label: "Wikidata", example: "Q2207226", icon: "i-lucide-globe" },
  {
    label: "MetaboLights",
    resourceType: "Dataset",
    example: "MTBLS1",
    icon: "i-lucide-database",
  },
  {
    label: "European Genome-phenome Archive (EGA) Dataset",
    resourceType: "Dataset",
    example: "EGAD00000000001",
    icon: "i-lucide-database",
  },
];

// The collection types in app/assets/json/collection-type.json
const pageLayouts = [
  {
    type: "project" as const,
    title: "For one piece of work",
    description:
      "Everything behind a study, story, book or talk in one link, with how the parts connect.",
    icon: "i-lucide-folder-kanban",
  },
  {
    type: "person" as const,
    title: "For a person",
    description:
      "Your work across projects and publishers, including the parts a publication list leaves out.",
    icon: "i-lucide-user",
  },
  {
    type: "organization" as const,
    title: "For a team or institution",
    description:
      "What your lab, newsroom, studio or nonprofit has made, and the people behind it.",
    icon: "i-lucide-building-2",
  },
];

const audiences = [
  {
    title: "Researchers and labs",
    description:
      "Connect papers, data, code and protocols, so a study can be understood, cited and reused as a whole.",
    icon: "i-lucide-flask-conical",
  },
  {
    title: "Journalists and podcasters",
    description:
      "Show the documents, interviews and data behind a story or episode, and keep a record of corrections.",
    icon: "i-lucide-mic",
  },
  {
    title: "Writers",
    description:
      "Keep every edition, translation, essay and review of your work together, wherever it was published.",
    icon: "i-lucide-pen-line",
  },
  {
    title: "Teachers and speakers",
    description:
      "Give a class or audience one link to the slides, readings and recordings.",
    icon: "i-lucide-presentation",
  },
  {
    title: "Open source maintainers",
    description:
      "Bring a project's repository, packages, docs and talks together.",
    icon: "i-lucide-code",
  },
  {
    title: "Nonprofits and archives",
    description:
      "Show funders and the public what a program produced, and where to find it.",
    icon: "i-lucide-landmark",
  },
];

const features = [
  {
    title: "Ready for research",
    description:
      "ORCID and ROR IDs, funding, and exports as DataCite and RO-Crate, so your work can be found and reused by people and software.",
    icon: "i-lucide-microscope",
  },
  {
    title: "Paste a list of links",
    description:
      "Add up to 50 at once. Titles and descriptions are filled in where they can be found. Your files stay where they are.",
    icon: "i-lucide-list-plus",
  },
  {
    title: "Relations",
    description:
      "Say how the parts connect, such as what cites, continues or is derived from what, so others can follow the thread.",
    icon: "i-lucide-git-fork",
  },
  {
    title: "Versions and changelog",
    description:
      "Work in drafts, publish when ready, and keep a clear record of what changed.",
    icon: "i-lucide-history",
  },
  {
    title: "Links that last",
    description:
      "Every published version has its own link and never changes, so a citation always leads to what its author saw.",
    icon: "i-lucide-fingerprint",
  },
  {
    title: "An address you can say out loud",
    description:
      "Choose a custom address for your collection. It always opens the latest version.",
    icon: "i-lucide-at-sign",
  },
  {
    title: "Embed it anywhere",
    description:
      "Show the list on your own website. It updates when you publish a new version.",
    icon: "i-lucide-code-xml",
  },
  {
    title: "Credit for everyone",
    description:
      "List the people and organizations who contributed, with their identifiers if they have them.",
    icon: "i-lucide-users",
  },
  {
    title: "Workspaces for teams",
    description:
      "Invite others, and choose who can edit, publish and administer.",
    icon: "i-lucide-building-2",
  },
];

const steps = [
  {
    key: "gather" as const,
    title: "Gather",
    description:
      "Start a collection and paste in your links, or add things by identifier, from a DOI to an ISBN. There are no files to upload.",
    icon: "i-lucide-plus",
  },
  {
    key: "connect" as const,
    title: "Connect",
    description:
      "Say how the parts relate to each other and to outside work: this paper cites that dataset, this story references that interview.",
    icon: "i-lucide-link",
  },
  {
    key: "publish" as const,
    title: "Publish",
    description:
      "Release a version to the public catalog, then share its link, cite it or embed it.",
    icon: "i-lucide-rocket",
  },
];

// Agents are the user's own: the app has no AI built in. Only list what they
// can do through the API (see dev/mermaid/17-agent-access.md)
const agentFeatures = [
  {
    task: "gather" as const,
    title: "Gather resources",
    description:
      "Ask your agent to find a project's papers, data and code, and add them to a draft.",
    icon: "i-lucide-search",
  },
  {
    task: "connect" as const,
    title: "Suggest connections",
    description:
      "It can add relations, such as which paper cites or supplements which dataset.",
    icon: "i-lucide-git-fork",
  },
  {
    task: "review" as const,
    title: "You review and publish",
    description:
      "An agent's changes are labeled in the draft, and only people can publish.",
    icon: "i-lucide-user-check",
  },
];

// The task shown in the agents picture
const agentTask = ref<(typeof agentFeatures)[number]["task"]>("gather");

const SOUND = {
  color: outputFamily("Sound").color.tile,
  icon: "i-lucide-mic",
};
const BOOK = { ...exampleOutputs.paper, icon: "i-lucide-book-open" };

// Made-up collections, to show the range. The first resource is the work
// itself, and `relation` is how each of the others relates to it
const previews = [
  {
    value: "study",
    label: "A study",
    icon: "i-lucide-microscope",
    title: "Human Retina Cell Atlas",
    address: "retina-atlas",
    resources: [
      {
        ...exampleOutputs.paper,
        title: "Single-cell atlas of the human retina",
        type: "Journal article",
      },
      {
        ...exampleOutputs.dataset,
        title: "scRNA-seq count matrices",
        type: "Dataset",
        relation: "Is supplement to",
      },
      {
        ...exampleOutputs.software,
        title: "Analysis notebooks and pipeline",
        type: "Software",
        relation: "Is cited by",
      },
    ],
  },
  {
    value: "story",
    label: "A story",
    icon: "i-lucide-newspaper",
    title: "The River Nobody Tested",
    address: "river-story",
    resources: [
      {
        ...exampleOutputs.paper,
        title: "The river nobody tested",
        type: "Article",
      },
      {
        ...SOUND,
        title: "Interview with a water engineer",
        type: "Audio interview",
        relation: "Is source of",
      },
      {
        ...exampleOutputs.dataset,
        title: "Water quality records, 2015 to 2025",
        type: "Dataset",
        relation: "Is referenced by",
      },
    ],
  },
  {
    value: "book",
    label: "A book",
    icon: "i-lucide-book-open",
    title: "Salt Roads",
    address: "salt-roads",
    resources: [
      { ...BOOK, title: "Salt Roads", type: "Book" },
      {
        ...exampleOutputs.paper,
        title: "The essay it grew from",
        type: "Essay",
        relation: "Is source of",
      },
      {
        ...SOUND,
        title: "Audiobook, read by the author",
        type: "Audio recording",
        relation: "Is variant form of",
      },
    ],
  },
];

const previewValue = ref("study");

const preview = computed(
  () =>
    previews.find(({ value }) => value === previewValue.value) ?? previews[0]!,
);

// Paused with the button in the footer
const marqueesPaused = useMarqueesPaused();

// The hero's examples change by themselves until someone picks one, the same way
// as the agents picture below
const previewPicked = ref(false);
const previewHovered = ref(false);
const previewFocused = ref(false);
const previewVisible = useElementVisibility(useTemplateRef("heroPreview"));

const previewPaused = computed(
  () =>
    marqueesPaused.value ||
    previewHovered.value ||
    previewFocused.value ||
    !previewVisible.value,
);

const nextPreview = () => {
  const index = previews.findIndex(({ value }) => value === previewValue.value);

  previewValue.value = previews[(index + 1) % previews.length]!.value;
};

const pickPreview = (value: string) => {
  previewPicked.value = true;
  previewValue.value = value;
};

// The agents picture moves through the tasks by itself until someone picks one.
// The bar under the current task is the timer, so the two stay in step and
// pausing its animation pauses both
const agentPicked = ref(false);
const agentHovered = ref(false);
const agentFocused = ref(false);
const agentsVisible = useElementVisibility(useTemplateRef("agents"));

const agentsPaused = computed(
  () =>
    marqueesPaused.value ||
    agentHovered.value ||
    agentFocused.value ||
    !agentsVisible.value,
);

const nextAgentTask = () => {
  const index = agentFeatures.findIndex(({ task }) => task === agentTask.value);

  agentTask.value = agentFeatures[(index + 1) % agentFeatures.length]!.task;
};

const pickAgentTask = (task: typeof agentTask.value) => {
  agentPicked.value = true;
  agentTask.value = task;
};
</script>

<template>
  <div>
    <UBanner
      :title="`${APP_NAME} is in alpha. Things may change or break.`"
      color="warning"
      icon="i-lucide-flask-conical"
    />

    <!-- Hero -->
    <div class="relative isolate overflow-hidden">
      <div
        class="absolute inset-0 -z-10 bg-[radial-gradient(var(--ui-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] [background-size:22px_22px]"
        aria-hidden="true"
      />

      <div
        class="absolute top-0 left-1/2 -z-10 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-amber-400/20 to-pink-500/20 blur-3xl"
        aria-hidden="true"
      />

      <UPageHero
        orientation="horizontal"
        headline="Built for research, open to everyone"
        :links="heroLinks"
        :ui="{
          container: 'lg:py-28',
          title: 'text-balance',
          description: 'max-w-xl text-pretty',
        }"
      >
        <template #title>
          Show everything
          <span
            class="bg-gradient-to-r from-amber-600 to-pink-600 bg-clip-text text-transparent dark:from-amber-400 dark:to-pink-400"
          >
            behind your work
          </span>
        </template>

        <template #description>
          Every discovery is made of many parts, and so is every story, book and
          project. Keep yours together, so others can see the whole picture and
          build on it.
        </template>

        <!-- Product preview -->
        <div
          ref="heroPreview"
          class="relative"
          @pointerenter="previewHovered = true"
          @pointerleave="previewHovered = false"
          @focusin="previewFocused = true"
          @focusout="previewFocused = false"
        >
          <div
            class="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-pink-500/15 to-amber-400/20 blur-2xl"
            aria-hidden="true"
          />

          <UCard
            class="bg-default/80 rounded-2xl shadow-xl backdrop-blur"
            :ui="{ body: 'p-0 sm:p-0' }"
          >
            <div
              class="border-default bg-elevated/50 divide-default grid grid-cols-3 divide-x border-b"
              role="group"
              aria-label="Example collections"
            >
              <button
                v-for="{ label, value, icon } in previews"
                :key="value"
                type="button"
                class="focus-visible:ring-inverted relative flex cursor-pointer items-center justify-center gap-2 px-3 py-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset"
                :class="
                  previewValue === value
                    ? 'bg-default text-highlighted'
                    : 'text-muted hover:text-highlighted hover:bg-elevated'
                "
                :aria-pressed="previewValue === value"
                @click="pickPreview(value)"
              >
                <span
                  v-if="previewValue === value"
                  class="absolute inset-x-0 top-0 h-0.5 origin-left bg-gradient-to-r from-amber-500 to-pink-500 motion-reduce:transform-none!"
                  :class="[
                    !previewPicked && 'auto-timer',
                    previewPaused && 'paused',
                  ]"
                  aria-hidden="true"
                  @animationend="nextPreview"
                />

                <UIcon :name="icon" class="size-4 shrink-0" />

                {{ label }}
              </button>
            </div>

            <!-- The frame stays still. Only what is in each row changes, from the
              top down -->
            <div
              class="border-default flex items-center gap-3 border-b px-5 py-4"
            >
              <div class="grid min-w-0 flex-1">
                <Transition name="swap">
                  <div
                    :key="preview.value"
                    class="col-start-1 row-start-1 flex min-w-0 items-center gap-3"
                  >
                    <UAvatar
                      alt=""
                      :src="entityAvatarUrl(`preview-${preview.value}`)"
                      size="lg"
                      class="shrink-0 rounded-[25%] bg-transparent"
                    />

                    <div class="min-w-0 flex-1">
                      <p class="text-highlighted truncate font-semibold">
                        {{ preview.title }}
                      </p>

                      <p class="text-muted text-sm">
                        3 resources · 2 relations
                      </p>
                    </div>
                  </div>
                </Transition>
              </div>

              <UBadge
                label="Published"
                color="success"
                variant="subtle"
                icon="i-lucide-circle-check"
              />
            </div>

            <ul class="divide-default divide-y">
              <li
                v-for="(resource, index) in preview.resources"
                :key="index"
                class="grid px-5 py-3"
                :style="{ '--swap-delay': `${(index + 1) * 70}ms` }"
              >
                <Transition name="swap">
                  <div
                    :key="preview.value"
                    class="col-start-1 row-start-1 flex min-w-0 items-center gap-3"
                  >
                    <IconTile :icon="resource.icon" :color="resource.color" />

                    <div class="min-w-0 flex-1">
                      <p class="text-highlighted truncate text-sm font-medium">
                        {{ resource.title }}
                      </p>

                      <p class="text-muted text-xs">{{ resource.type }}</p>
                    </div>

                    <UBadge
                      v-if="'relation' in resource"
                      :label="resource.relation"
                      color="neutral"
                      variant="outline"
                      size="sm"
                      icon="i-lucide-corner-left-up"
                      class="hidden sm:inline-flex"
                    />
                  </div>
                </Transition>
              </li>
            </ul>

            <div
              class="border-default bg-elevated/50 text-muted flex items-center gap-2 rounded-b-2xl border-t px-5 py-3 text-xs"
              :style="{ '--swap-delay': '280ms' }"
            >
              <UIcon name="i-lucide-link" class="size-4 shrink-0" />

              <span class="flex min-w-0 font-mono">
                <span class="shrink-0">{{ SITE_HOST }}/view/</span>

                <span class="grid min-w-0">
                  <Transition name="swap">
                    <span
                      :key="preview.value"
                      class="col-start-1 row-start-1 truncate"
                    >
                      {{ preview.address }}
                    </span>
                  </Transition>
                </span>
              </span>
            </div>
          </UCard>
        </div>
      </UPageHero>
    </div>

    <!-- Why -->
    <UPageSection
      :headline="`Why ${APP_NAME}`"
      title="Research is published in pieces, and so is most good work"
      :description="`Each part may have a good home of its own. What gets lost is how they fit together, and that is what ${APP_NAME} records.`"
      :features="problems"
      :ui="{ title: 'text-balance' }"
      class="bg-elevated/40 border-default border-y"
    >
      <PictureConnected />
    </UPageSection>

    <!-- Features -->
    <UPageSection
      headline="Features"
      title="Everything your work needs to travel together"
      description="Built around the FAIR principles, so your work stays findable, accessible, interoperable and reusable. That helps a news story as much as a study."
      :features="features"
      :ui="{ title: 'text-balance' }"
    >
      <div class="text-center">
        <h3 class="text-highlighted text-lg font-semibold">
          Works with wherever your work already lives
        </h3>

        <p class="text-muted mx-auto mt-1 max-w-2xl">
          Any web address will do. When there is something more permanent,
          choose from more than 700 types of identifier, from data repositories,
          scientific databases, archives, publishers and registries.
        </p>
      </div>

      <!-- The moving copies repeat, so screen readers get this list instead -->
      <ul class="sr-only">
        <li v-for="type in identifierExamples" :key="type.label">
          {{ type.label }}
        </li>
      </ul>

      <!-- Fixed height, so the page doesn't jump when the rows load -->
      <div
        class="h-40 space-y-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]"
        aria-hidden="true"
      >
        <ClientOnly>
          <Vue3Marquee
            clone
            pause-on-hover
            pause-on-reduced-motion
            :pause="marqueesPaused"
            :duration="160"
          >
            <IdentifierTypeCard
              v-for="type in identifierExamples"
              :key="type.label"
              v-bind="type"
              class="mx-2"
            />
          </Vue3Marquee>

          <IdentifierTypeMarquee
            :paused="marqueesPaused"
            :exclude="identifierExamples.map(({ label }) => label)"
          />
        </ClientOnly>
      </div>

      <div class="text-center">
        <UButton
          label="View the full list of identifier types"
          to="/identifiers"
          color="neutral"
          variant="link"
          trailing-icon="i-lucide-arrow-right"
        />
      </div>

      <IdentifierCredit class="mx-auto w-full max-w-4xl" />
    </UPageSection>

    <!-- How it works -->
    <UPageSection
      headline="How it works"
      title="From scattered links to one page you can stand behind"
      class="bg-elevated/40 border-default border-y"
    >
      <ol class="grid gap-6 md:grid-cols-3">
        <li
          v-for="(step, index) in steps"
          :key="step.title"
          class="border-default bg-default relative rounded-2xl border p-6"
        >
          <PictureStep :step="step.key" class="mb-6" />

          <div class="mb-4 flex items-center justify-between">
            <div
              class="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-[25%]"
            >
              <UIcon :name="step.icon" class="size-5" />
            </div>

            <span class="text-dimmed font-mono text-sm">
              0{{ index + 1 }}
            </span>
          </div>

          <h3 class="text-highlighted text-lg font-semibold">
            {{ step.title }}
          </h3>

          <p class="text-muted mt-1 text-sm">
            {{ step.description }}
          </p>
        </li>
      </ol>
    </UPageSection>

    <!-- Who it's for -->
    <UPageSection
      headline="Who it's for"
      title="Made for science. Useful for your work too"
      description="If your work has sources, parts or versions, you can use it the way researchers do."
      :features="audiences"
      :ui="{ title: 'text-balance' }"
    >
      <div class="text-center">
        <h3 class="text-highlighted text-lg font-semibold">
          A page laid out to match
        </h3>

        <p class="text-muted mx-auto mt-1 max-w-2xl">
          Choose what your collection is about, and its public page puts the
          right things first.
        </p>
      </div>

      <ul class="grid gap-x-8 gap-y-12 lg:grid-cols-3">
        <PictureFeature
          v-for="{ type, ...layout } in pageLayouts"
          :key="type"
          v-bind="layout"
        >
          <PicturePageLayout :type="type" />
        </PictureFeature>
      </ul>
    </UPageSection>

    <!-- Agents -->
    <UPageSection
      headline="Agents"
      title="Get help keeping collections up to date"
      class="bg-elevated/40 border-default border-y"
      description="Already use an AI agent or a script? Give it access to the collections you choose, and let it do some of the legwork."
      :ui="{ title: 'text-balance' }"
    >
      <!-- One picture beside the tasks, so this section doesn't repeat the
        three columns above it -->
      <div
        ref="agents"
        class="grid items-center gap-8 lg:grid-cols-2 lg:gap-x-16"
        @pointerenter="agentHovered = true"
        @pointerleave="agentHovered = false"
        @focusin="agentFocused = true"
        @focusout="agentFocused = false"
      >
        <div class="flex flex-col gap-2 lg:self-end">
          <button
            v-for="feature in agentFeatures"
            :key="feature.task"
            type="button"
            :aria-pressed="agentTask === feature.task"
            class="relative flex items-start gap-3 overflow-hidden rounded-xl border p-4 text-left transition"
            :class="
              agentTask === feature.task
                ? 'border-default bg-default shadow-sm'
                : 'hover:bg-elevated/60 border-transparent'
            "
            @click="pickAgentTask(feature.task)"
          >
            <span
              v-if="!agentPicked && agentTask === feature.task"
              aria-hidden="true"
              class="auto-timer bg-primary absolute inset-x-0 bottom-0 h-0.5 origin-left"
              :class="agentsPaused && 'paused'"
              @animationend="nextAgentTask"
            />

            <UIcon
              :name="feature.icon"
              class="mt-0.5 size-5 shrink-0"
              :class="
                agentTask === feature.task ? 'text-primary' : 'text-dimmed'
              "
            />

            <span>
              <span class="text-highlighted block font-semibold">
                {{ feature.title }}
              </span>

              <span class="text-muted mt-1 block text-sm">
                {{ feature.description }}
              </span>
            </span>
          </button>
        </div>

        <Transition
          mode="out-in"
          enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
          enter-from-class="translate-y-1 opacity-0"
          leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
          leave-to-class="opacity-0"
        >
          <PictureAgent
            :key="agentTask"
            :task="agentTask"
            class="h-72 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-80"
          />
        </Transition>

        <!-- Below the picture on a phone, so the picture stays near the tasks -->
        <div class="text-center lg:self-start lg:px-4 lg:text-left">
          <UButton
            label="How agents work"
            to="/docs#agents"
            size="lg"
            color="neutral"
            variant="subtle"
            trailing-icon="i-lucide-arrow-right"
          />
        </div>
      </div>
    </UPageSection>

    <!-- Call to action -->
    <UPageSection>
      <!-- The hero's dots and glow, so the page ends the way it starts -->
      <div class="relative isolate overflow-hidden rounded-lg">
        <div
          class="absolute inset-0 -z-10 bg-[radial-gradient(var(--ui-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)] [background-size:22px_22px]"
          aria-hidden="true"
        />

        <div
          class="absolute top-1/2 left-1/2 -z-10 h-64 w-[40rem] max-w-full -translate-1/2 rounded-full bg-gradient-to-r from-amber-400/35 to-pink-500/35 blur-3xl"
          aria-hidden="true"
        />

        <UPageCTA
          title="Show what is behind your work"
          description="Create an account, set up a workspace and publish your first collection in minutes."
          variant="subtle"
          :links="[
            {
              label: loggedIn ? 'Go to dashboard' : 'Get started',
              to: loggedIn ? '/dashboard' : '/signup',
              size: 'lg',
              trailingIcon: 'i-lucide-arrow-right',
            },
            {
              label: 'Read the docs',
              to: '/docs',
              size: 'lg',
              color: 'neutral',
              variant: 'ghost',
            },
          ]"
          class="overflow-hidden"
        />

        <!-- Only where there is room beside the text -->
        <PictureConstellation class="absolute inset-0 hidden xl:block" />
      </div>
    </UPageSection>
  </div>
</template>

<style scoped>
/* Fills over the time each task or example is shown. With reduced motion it
   never runs, so they don't move on by themselves */
.auto-timer {
  transform: scaleX(0);
}

@media (prefers-reduced-motion: no-preference) {
  .auto-timer {
    animation: auto-timer 6s linear;
  }
}

.auto-timer.paused {
  animation-play-state: paused;
}

/* The old content lifts away while the new content rises into its place. Each
   row sets its own delay */
.swap-enter-active {
  transition:
    opacity 350ms ease-out,
    transform 450ms cubic-bezier(0.22, 1, 0.36, 1),
    filter 350ms ease-out;
  transition-delay: calc(var(--swap-delay, 0ms) + 90ms);
}

.swap-leave-active {
  pointer-events: none;
  transition:
    opacity 180ms ease-in,
    transform 180ms ease-in,
    filter 180ms ease-in;
  transition-delay: var(--swap-delay, 0ms);
}

.swap-enter-from {
  opacity: 0;
  filter: blur(4px);
  transform: translateY(10px);
}

.swap-leave-to {
  opacity: 0;
  filter: blur(4px);
  transform: translateY(-8px);
}

@media (prefers-reduced-motion: reduce) {
  .swap-enter-active,
  .swap-leave-active {
    transition: none;
  }
}

@keyframes auto-timer {
  to {
    transform: scaleX(1);
  }
}
</style>
