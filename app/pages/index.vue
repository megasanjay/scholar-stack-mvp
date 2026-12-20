<script setup lang="ts">
import { useElementVisibility } from "@vueuse/core";

definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Connect your research outputs",
  description:
    "Bring the papers, datasets, code and protocols behind your research into one collection, show how they relate, and publish versions others can cite.",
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
    title: "Outputs are scattered",
    description:
      "The paper is with a journal, the data in a repository and the code on GitHub. Finding one doesn't mean finding the rest.",
    icon: "i-lucide-unlink",
  },
  {
    title: "Links don't explain themselves",
    description:
      "A list of links doesn't say which dataset a paper used, or which code produced a result.",
    icon: "i-lucide-circle-help",
  },
  {
    title: "Research keeps changing",
    description:
      "Data gets corrected and software gets new releases. Readers need to know what belonged together at the time.",
    icon: "i-lucide-refresh-cw",
  },
];

// A few of the active types in app/assets/json/prefix.json, with its labels and
// example identifiers. IdentifierTypeMarquee goes through the rest
const identifierExamples = [
  { label: "DOI", example: "10.1038/nbt1156", icon: "i-lucide-fingerprint" },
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
    label: "ISBN",
    resourceType: "Book",
    example: "9781584885658",
    icon: "i-lucide-book-open",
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
const audiences = [
  {
    type: "project" as const,
    title: "For a project",
    description:
      "Share everything behind a study in one link: its data, code, protocols and papers.",
    icon: "i-lucide-folder-kanban",
  },
  {
    type: "person" as const,
    title: "For a researcher",
    description:
      "Show your work across projects, including the datasets and software a publication list leaves out.",
    icon: "i-lucide-user",
  },
  {
    type: "organization" as const,
    title: "For a lab or institution",
    description:
      "Present what your group has produced, and the people behind it, in one place.",
    icon: "i-lucide-building-2",
  },
];

const features = [
  {
    title: "Collections",
    description:
      "Group papers, datasets, code and protocols in one place. Your files stay where they are already published.",
    icon: "i-lucide-layers",
  },
  {
    title: "Relations",
    description:
      "Describe how outputs connect, such as what was derived from, cites or supplements what, so others can follow the thread.",
    icon: "i-lucide-git-fork",
  },
  {
    title: "Versions & changelog",
    description:
      "Work in drafts, publish when ready, and keep a clear record of what changed between every version.",
    icon: "i-lucide-history",
  },
  {
    title: "Citable versions",
    description:
      "Every published version has its own link and never changes, so a citation always leads to what its author saw.",
    icon: "i-lucide-fingerprint",
  },
  {
    title: "Creators & credit",
    description:
      "List everyone who contributed, with their roles and identifiers, so credit lands where it belongs.",
    icon: "i-lucide-users",
  },
  {
    title: "Workspaces for teams",
    description:
      "Invite collaborators into shared workspaces and manage who can edit, publish and administer.",
    icon: "i-lucide-building-2",
  },
];

const steps = [
  {
    key: "gather" as const,
    title: "Gather",
    description:
      "Start a collection and add outputs by their identifiers, from a DOI to a database accession number. There are no files to upload.",
    icon: "i-lucide-plus",
  },
  {
    key: "connect" as const,
    title: "Connect",
    description:
      "Say how outputs relate to each other and to outside work: this paper cites that dataset, this code is derived from that.",
    icon: "i-lucide-link",
  },
  {
    key: "publish" as const,
    title: "Publish",
    description: "Release a versioned, citable snapshot to the public catalog.",
    icon: "i-lucide-rocket",
  },
];

// Agents are the user's own: SciConnect has no AI built in. Only list what they
// can do through the API (see dev/mermaid/17-agent-access.md)
const agentFeatures = [
  {
    task: "gather" as const,
    title: "Gather outputs",
    description:
      "Ask your agent to find a project's papers, datasets and code, and add them to a draft.",
    icon: "i-lucide-search",
  },
  {
    task: "connect" as const,
    title: "Suggest connections",
    description:
      "It can add relations between outputs, such as which paper cites or supplements which dataset.",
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

const previewResources = [
  {
    seed: "preview-paper",
    title: "Single-cell atlas of the human retina",
    type: "Journal article",
    ...exampleOutputs.paper,
  },
  {
    seed: "preview-dataset",
    title: "scRNA-seq count matrices (v2)",
    type: "Dataset",
    ...exampleOutputs.dataset,
  },
  {
    seed: "preview-code",
    title: "Analysis notebooks and pipeline",
    type: "Software",
    ...exampleOutputs.software,
  },
];

// Paused with the button in the footer
const marqueesPaused = useMarqueesPaused();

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

// Demo placeholders: replace the university logos with real users before launch
// Copied into public, so a change on another site can't break or swap them. The
// backgrounds must be transparent, or dark mode inverts them into black boxes
const logos = [
  {
    src: "/images/logos/fair-data-innovations-hub.svg",
    alt: "FAIR Data Innovations Hub",
  },
  {
    src: "/images/logos/california-medical-innovations-institute.png",
    alt: "California Medical Innovations Institute",
  },
  {
    src: "/images/logos/acculab.png",
    alt: "AccuLab",
  },
  {
    src: "/images/logos/3dt-holdings.png",
    alt: "3DT Holdings",
  },
  {
    src: "/images/logos/uc-san-diego.svg",
    alt: "UC San Diego",
  },
  {
    src: "/images/logos/stanford.svg",
    alt: "Stanford University",
  },
  {
    src: "/images/logos/uc-san-francisco.svg",
    alt: "UC San Francisco",
  },
  {
    src: "/images/logos/mit.svg",
    alt: "Massachusetts Institute of Technology",
  },
  {
    src: "/images/logos/harvard.svg",
    alt: "Harvard University",
  },
];
</script>

<template>
  <div>
    <UBanner
      title="SciConnect is in alpha. Things may change or break."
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
        headline="For researchers, labs and institutions"
        :links="heroLinks"
        :ui="{
          container: 'lg:py-28',
          title: 'text-balance',
          description: 'max-w-xl text-pretty',
        }"
      >
        <template #title>
          Creating the
          <span
            class="bg-gradient-to-r from-amber-600 to-pink-600 bg-clip-text text-transparent dark:from-amber-400 dark:to-pink-400"
          >
            connections that matter
          </span>
        </template>

        <template #description>
          Every discovery is made of many parts. Keep yours together, so others
          can see the whole picture and build on it.
        </template>

        <!-- Product preview -->
        <div class="relative">
          <div
            class="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-pink-500/15 to-amber-400/20 blur-2xl"
            aria-hidden="true"
          />

          <UCard
            class="bg-default/80 rounded-2xl shadow-xl backdrop-blur"
            :ui="{ body: 'p-0 sm:p-0' }"
          >
            <div
              class="border-default flex items-center gap-3 border-b px-5 py-4"
            >
              <UAvatar
                alt=""
                :src="entityAvatarUrl('preview-collection')"
                size="lg"
                class="shrink-0 rounded-[25%] bg-transparent"
              />

              <div class="min-w-0 flex-1">
                <p class="text-highlighted truncate font-semibold">
                  Human Retina Cell Atlas
                </p>

                <p class="text-muted text-sm">3 resources · 4 relations</p>
              </div>

              <UBadge
                label="v1.2"
                color="success"
                variant="subtle"
                icon="i-lucide-circle-check"
              />
            </div>

            <ul class="divide-default divide-y">
              <li
                v-for="(resource, index) in previewResources"
                :key="resource.seed"
                class="relative flex items-center gap-3 px-5 py-3"
              >
                <IconTile :icon="resource.icon" :color="resource.color" />

                <div class="min-w-0 flex-1">
                  <p class="text-highlighted truncate text-sm font-medium">
                    {{ resource.title }}
                  </p>

                  <p class="text-muted text-xs">{{ resource.type }}</p>
                </div>

                <UBadge
                  v-if="index > 0"
                  :label="index === 1 ? 'Supplements' : 'Derived from'"
                  color="neutral"
                  variant="outline"
                  size="sm"
                  icon="i-lucide-corner-left-up"
                  class="hidden sm:inline-flex"
                />
              </li>
            </ul>

            <div
              class="border-default bg-elevated/50 text-muted flex items-center gap-2 rounded-b-2xl border-t px-5 py-3 text-xs"
            >
              <UIcon name="i-lucide-fingerprint" class="size-4 shrink-0" />

              <span class="truncate font-mono">sciconnect.io/view/v42</span>
            </div>
          </UCard>
        </div>
      </UPageHero>
    </div>

    <!-- Partners -->
    <UContainer class="py-8">
      <p class="text-muted mb-6 text-center text-sm font-medium">
        Used by researchers and teams at
      </p>

      <!-- Mask fades the edges in both light and dark mode -->
      <div
        class="[mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]"
      >
        <ClientOnly>
          <Vue3Marquee
            clone
            pause-on-hover
            pause-on-reduced-motion
            :pause="marqueesPaused"
            :duration="30"
          >
            <img
              v-for="logo in logos"
              :key="logo.alt"
              :src="logo.src"
              :alt="logo.alt"
              :title="logo.alt"
              class="mx-10 h-10 w-auto max-w-36 object-contain opacity-60 grayscale transition hover:opacity-100 hover:grayscale-0 dark:invert dark:hover:grayscale"
            />
          </Vue3Marquee>
        </ClientOnly>
      </div>

      <p class="text-dimmed mx-auto mt-6 max-w-2xl text-center text-xs">
        All names and logos are trademarks of their respective owners. Their
        display does not imply endorsement of SciConnect.
      </p>
    </UContainer>

    <!-- Why -->
    <UPageSection
      headline="Why SciConnect"
      title="Research is published in pieces"
      description="Each output may have a good home of its own. What gets lost is how they fit together, and that is what SciConnect records."
      :features="problems"
      :ui="{ title: 'text-balance' }"
      class="bg-elevated/40 border-default border-y"
    >
      <PictureConnected />
    </UPageSection>

    <!-- Features -->
    <UPageSection
      headline="Features"
      title="Everything your research outputs need to travel together"
      description="Built around the FAIR principles, so your work stays findable, accessible, interoperable and reusable."
      :features="features"
      :ui="{ title: 'text-balance' }"
    >
      <div class="text-center">
        <h3 class="text-highlighted text-lg font-semibold">
          Works with the repositories you already use
        </h3>

        <p class="text-muted mx-auto mt-1 max-w-2xl">
          Choose from more than 700 types of identifier, from data repositories,
          scientific databases, archives and registries.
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
      title="From scattered links to a citable record"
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
      title="One study, one person or a whole institution"
      description="Choose what your collection is about, and its public page is laid out to match."
      :ui="{ title: 'text-balance' }"
    >
      <ul class="grid gap-x-8 gap-y-12 lg:grid-cols-3">
        <PictureFeature
          v-for="{ type, ...audience } in audiences"
          :key="type"
          v-bind="audience"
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
              class="agent-timer bg-primary absolute inset-x-0 bottom-0 h-0.5 origin-left"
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
          title="Start connecting your research"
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
/* Fills over the time each task is shown. With reduced motion it never runs,
   so the tasks don't move on by themselves */
.agent-timer {
  transform: scaleX(0);
}

@media (prefers-reduced-motion: no-preference) {
  .agent-timer {
    animation: agent-timer 6s linear;
  }
}

.agent-timer.paused {
  animation-play-state: paused;
}

@keyframes agent-timer {
  to {
    transform: scaleX(1);
  }
}
</style>
