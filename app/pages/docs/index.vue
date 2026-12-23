<script setup lang="ts">
import type { DropdownMenuItem, NavigationMenuItem } from "@nuxt/ui";

definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Docs",
  description:
    "What SciConnect is for, and how to group, connect and publish your research outputs with it.",
});

const groups = [
  {
    label: "Start here",
    sections: [
      {
        id: "overview",
        label: "What is SciConnect?",
        icon: "i-lucide-compass",
      },
      {
        id: "getting-started",
        label: "Getting started",
        icon: "i-lucide-rocket",
      },
    ],
  },
  {
    label: "Concepts",
    sections: [
      { id: "workspaces", label: "Workspaces", icon: "i-lucide-building-2" },
      { id: "collections", label: "Collections", icon: "i-lucide-library" },
      { id: "resources", label: "Resources", icon: "i-lucide-file-text" },
      { id: "relations", label: "Relations", icon: "i-lucide-git-fork" },
      { id: "publishing", label: "Publishing", icon: "i-lucide-send" },
    ],
  },
  {
    label: "Automate",
    sections: [
      { id: "agents", label: "Agents", icon: "i-lucide-bot" },
      { id: "api", label: "API", icon: "i-lucide-braces" },
    ],
  },
  {
    label: "Help",
    sections: [{ id: "faq", label: "FAQ", icon: "i-lucide-circle-help" }],
  },
];

const sections = groups.flatMap((group) => group.sections);

const { isHidden: isHeaderHidden } = useHeaderScroll();
const currentId = useCurrentSection(sections.map(({ id }) => id));

const currentLabel = computed(
  () => sections.find(({ id }) => id === currentId.value)?.label,
);

const navItems = computed<NavigationMenuItem[][]>(() =>
  groups.map((group) => [
    { label: group.label, type: "label" },
    ...group.sections.map(({ id, icon, label }) => ({
      active: id === currentId.value,
      icon,
      label,
      to: `#${id}`,
    })),
  ]),
);

const menuItems: DropdownMenuItem[][] = groups.map((group) =>
  group.sections.map(({ id, icon, label }) => ({ icon, label, to: `#${id}` })),
);

const quickLinks = [
  {
    title: "Create a workspace",
    description: "Set up a home for your team's collections.",
    icon: "i-lucide-building-2",
    to: "#workspaces",
  },
  {
    title: "Start a collection",
    description: "Group related datasets, software and papers.",
    icon: "i-lucide-library",
    to: "#collections",
  },
  {
    title: "Publish a version",
    description: "Share a citable snapshot with the world.",
    icon: "i-lucide-send",
    to: "#publishing",
  },
];

const concepts = [
  {
    term: "Resource",
    description:
      "One research output, such as a paper, dataset or software release, known by its identifier.",
  },
  {
    term: "Relation",
    description:
      "How two outputs connect: this dataset supplements that paper, this code is derived from that code.",
  },
  {
    term: "Collection",
    description:
      "Resources that belong together, the relations between them, and the people to credit.",
  },
  {
    term: "Version",
    description:
      "A published snapshot of a collection. It never changes, so it can be cited.",
  },
];

const collectionTypes = [
  {
    type: "Project",
    description: "The data, code and papers from a single study.",
    icon: "i-lucide-flask-conical",
    color: iconColors.indigo.tile,
  },
  {
    type: "Person",
    description: "One researcher's work across projects.",
    icon: "i-lucide-user",
    color: iconColors.emerald.tile,
  },
  {
    type: "Organization",
    description: "The outputs and people of a lab, group or institution.",
    icon: "i-lucide-building-2",
    color: iconColors.teal.tile,
  },
  {
    type: "Other",
    description: "Anything that doesn't fit the other types.",
    icon: "i-lucide-shapes",
    color: iconColors.neutral.tile,
  },
];

const roles = [
  {
    role: "Owner",
    description:
      "Everything an admin can do, plus change the workspace's details, move collections out of it, choose its admins and transfer ownership to one of them.",
  },
  {
    role: "Admin",
    description: "Invite people, and edit and publish every collection.",
  },
  {
    role: "Member",
    description: "See every collection and create their own.",
  },
];

const versionLinks = [
  {
    title: "This version",
    url: "sciconnect.io/view/v42",
    description: "Never changes. Use it to cite exactly what you saw.",
    icon: "i-lucide-lock",
  },
  {
    title: "The latest version",
    url: "sciconnect.io/view/c7",
    description: "Always the newest. Use it to point people to the collection.",
    icon: "i-lucide-refresh-cw",
  },
];

const versionNumbers = [
  {
    example: "2026.38.0",
    title: "The version's name",
    description:
      "Says when it was published, and is what people see on the collection's page.",
  },
  {
    example: "v58",
    title: "The version's ID",
    description:
      "Used in its link. Versions from every collection on SciConnect share one sequence, so the number doesn't say how many versions yours has.",
  },
  {
    example: "c7",
    title: "The collection's ID",
    description:
      "Used in the link to the latest version. It stays the same each time you publish.",
  },
];

const versionNameExamples = [
  {
    when: "March 11, 2026",
    name: "2026.11.0",
    description: "Your first version, published in week 11.",
  },
  {
    when: "March 12, 2026",
    name: "2026.11.1",
    description: "Still week 11, so only the counter goes up.",
  },
  {
    when: "September 16, 2026",
    name: "2026.38.0",
    description: "A new week, so the counter starts at 0 again.",
  },
];

const agentAccess = [
  {
    title: "Agents can",
    icon: "i-lucide-check",
    color: "text-success",
    items: [
      "Add, edit and remove resources in a draft",
      "Add, edit and remove relations in a draft",
    ],
  },
  {
    title: "Agents can't",
    icon: "i-lucide-x",
    color: "text-error",
    items: [
      "Publish a version",
      "Delete collections",
      "Change settings or members",
    ],
  },
];

const agentPrompt =
  "Read https://sciconnect.io/agents.md and follow it. Your token is in the SCICONNECT_TOKEN environment variable. Find papers from the last month that cite the datasets in my collection, and add them.";

// The default colors are too pale to read on a light background
const calloutUi = { description: "text-muted", title: "text-highlighted" };

const steps = [
  {
    title: "Create an account",
    description: "Sign up, and a personal workspace is created for you.",
  },
  {
    title: "Create a collection",
    description:
      "From your dashboard, create a collection in one of your workspaces. Say what it covers, and add its creators so they get credit.",
  },
  {
    title: "Add resources",
    description:
      "Add each research output (a dataset, a repository, a preprint) with its identifier and a short description.",
  },
  {
    title: "Describe relations",
    description:
      "Link resources to each other and to outside work so readers can see how they fit together.",
  },
  {
    title: "Publish",
    description:
      "Say what changed in the changelog, then publish a version. It appears in the catalog, with a link to share and cite.",
  },
];

const agentSteps = [
  {
    title: "Create a token",
    description:
      "In your workspace's settings, open Agents and add one. Choose the collections it can edit and when its access ends.",
  },
  {
    title: "Set up your agent",
    description:
      "Store the token as a secret where your agent runs, for example in an environment variable. Don't paste it into a prompt or a shared document.",
  },
  {
    title: "Tell it what to do",
    description:
      "Point it to the agent instructions and say what to look for. Run it whenever you like, or on a schedule.",
  },
  {
    title: "Review and publish",
    description:
      "The collection's publishers get a notification when the agent is done. Changes it made are labeled in the draft, where you can compare edits with the published version and see warnings for identifiers that couldn't be found. Fix or remove anything wrong, then publish.",
  },
];

// Labels and examples from app/assets/json/prefix.json
const identifierExamples = [
  {
    ...exampleOutputs.paper,
    kind: "Papers and books",
    types: "DOI, arXiv, PubMed, ISBN",
    example: "arxiv:0807.4956v1",
  },
  {
    ...exampleOutputs.dataset,
    kind: "Datasets",
    types: "DOI, Gene Expression Omnibus, BioProject",
    example: "geo:GDS1234",
  },
  {
    color: iconColors.teal.tile,
    icon: "i-lucide-table-2",
    kind: "Database records",
    types: "UniProt, Protein Data Bank, NCBI Gene, ChEBI",
    example: "uniprot:P0DP23",
  },
  {
    ...exampleOutputs.software,
    kind: "Software",
    types: "GitHub, PyPI, Software Heritage",
    example: "pypi:numpy",
  },
  {
    color: iconColors.red.tile,
    icon: "i-lucide-stethoscope",
    kind: "Clinical trials",
    types: "ClinicalTrials.gov",
    example: "clinicaltrials:NCT00222573",
  },
  {
    color: iconColors.lime.tile,
    icon: "i-lucide-test-tube",
    kind: "Materials and samples",
    types: "RRID, Addgene, IGSN",
    example: "addgene:50943",
  },
  {
    color: iconColors.emerald.tile,
    icon: "i-lucide-users",
    kind: "People and organizations",
    types: "ORCID, ROR",
    example: "ror:03yrm5c26",
  },
];

// Types from app/assets/json/relation-type.json
const relationTypes = [
  {
    type: "IsSupplementTo",
    from: { ...exampleOutputs.dataset, label: "Dataset" },
    to: { ...exampleOutputs.paper, label: "Paper" },
  },
  {
    type: "IsDerivedFrom",
    from: { ...exampleOutputs.dataset, label: "Cleaned dataset" },
    to: { ...exampleOutputs.dataset, label: "Raw data" },
  },
  {
    type: "References",
    from: { ...exampleOutputs.paper, label: "Paper" },
    to: { ...exampleOutputs.software, label: "Software package" },
  },
  {
    type: "IsNewVersionOf",
    from: { ...exampleOutputs.model, label: "Model, version 2" },
    to: { ...exampleOutputs.model, label: "Model, version 1" },
  },
];

const faq = [
  {
    label: "Does SciConnect store my data or code?",
    content:
      "No. Keep your files in a repository such as Zenodo or GitHub. SciConnect records where each output is, what it is and how it relates to the others.",
  },
  {
    label: "Can I add work that isn't mine?",
    content:
      "Yes. Add an output as a resource when it belongs in the collection. If your work only builds on it or cites it, add a relation to it as outside work instead. List only the collection's own contributors as its creators.",
  },
  {
    label: "Who can see my collection?",
    content:
      "Drafts are visible only to members of the collection's workspace. Once you publish a version, that version is public in the catalog.",
  },
  {
    label: "Can I edit a published version?",
    content:
      "No. Published versions are fixed so citations stay stable. Make your changes in the draft and publish a new version instead.",
  },
  {
    label: "Why is my first version v42 and not v1?",
    content:
      "The number after v is an ID shared by every collection on SciConnect, not a count of your versions. The version's name, such as 2026.38.0, says when it was published.",
  },
  {
    label: "Can I move a collection to another workspace?",
    content:
      "Yes, if you own its workspace and belong to the other one. Start from the collection's settings. If you aren't an owner or admin of the destination, one of them has to approve the move.",
  },
  {
    label: "What identifiers are supported?",
    content:
      "More than 700 types, from data repositories, scientific databases, archives and registries. They include DOI, arXiv, PubMed, GitHub, UniProt, Protein Data Bank and ClinicalTrials.gov. The list comes from the identifiers.org registry. You can use a URL for anything that has no other identifier.",
  },
];
</script>

<template>
  <div>
    <div class="border-default relative isolate overflow-hidden border-b">
      <div
        class="absolute inset-0 -z-10 bg-[radial-gradient(var(--ui-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] [background-size:22px_22px]"
        aria-hidden="true"
      />

      <div
        class="absolute -top-40 left-1/2 -z-10 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-amber-400/20 to-pink-500/20 blur-3xl"
        aria-hidden="true"
      />

      <UContainer class="py-12 sm:py-16">
        <h1
          class="text-highlighted text-4xl font-bold tracking-tight text-balance sm:text-5xl"
        >
          Learn to
          <span
            class="bg-gradient-to-r from-amber-500 to-pink-500 bg-clip-text text-transparent"
          >
            connect your research
          </span>
        </h1>

        <p class="text-muted mt-4 text-lg">
          What SciConnect is for, and how to group, connect and publish your
          research outputs with it.
        </p>

        <ul class="mt-10 grid gap-4 sm:grid-cols-3">
          <li v-for="link in quickLinks" :key="link.title">
            <NuxtLink
              :to="link.to"
              class="group border-default bg-default hover:border-inverted focus-visible:outline-primary flex h-full items-center gap-4 rounded-2xl border p-4 transition-colors sm:flex-col sm:items-start sm:p-5"
            >
              <div
                class="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-[25%]"
              >
                <UIcon :name="link.icon" class="size-5" />
              </div>

              <div>
                <p
                  class="text-highlighted flex items-center gap-1 font-semibold"
                >
                  {{ link.title }}
                  <UIcon
                    name="i-lucide-arrow-right"
                    class="size-4 transition-transform group-hover:translate-x-1"
                  />
                </p>

                <p class="text-muted mt-1 text-sm">{{ link.description }}</p>
              </div>
            </NuxtLink>
          </li>
        </ul>
      </UContainer>
    </div>

    <UContainer>
      <UPage>
        <template #left>
          <UPageAside>
            <UNavigationMenu
              :items="navItems"
              orientation="vertical"
              aria-label="On this page"
            />
          </UPageAside>
        </template>

        <!-- Stands in for the sidebar on small screens, and sits under the header whenever that is showing -->
        <div
          class="border-default bg-default/90 sticky z-40 -mx-4 border-b px-4 py-2 backdrop-blur transition-[top] duration-200 motion-reduce:transition-none sm:-mx-6 sm:px-6 lg:hidden"
          :class="isHeaderHidden ? 'top-0' : 'top-(--ui-header-height)'"
        >
          <UDropdownMenu :items="menuItems" :content="{ align: 'start' }">
            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-list"
              trailing-icon="i-lucide-chevron-down"
              block
              :ui="{ trailingIcon: 'ms-auto' }"
            >
              <span class="sr-only">On this page:</span>
              {{ currentLabel }}
            </UButton>
          </UDropdownMenu>
        </div>

        <UPageBody class="space-y-14">
          <DocsSection
            id="overview"
            title="What is SciConnect?"
            icon="i-lucide-compass"
          >
            <DocsText>
              The outputs of one study usually end up in different places: the
              paper with a journal, the data in a repository, the code on
              GitHub. Each can be found on its own, but how they fit together is
              easily lost.
            </DocsText>

            <DocsText>
              SciConnect records those connections. You group related outputs
              into a collection, describe how they relate, and publish it as a
              version others can find, explore and cite. The same record is
              available to software in standard formats.
            </DocsText>

            <DocsCollectionDiagram />

            <dl class="grid gap-x-10 gap-y-6 pt-3 sm:grid-cols-2">
              <div
                v-for="concept in concepts"
                :key="concept.term"
                class="border-accented border-l-2 pl-4"
              >
                <dt class="text-highlighted font-semibold">
                  {{ concept.term }}
                </dt>

                <dd class="text-muted mt-1 text-sm leading-6">
                  {{ concept.description }}
                </dd>
              </div>
            </dl>
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection
            id="getting-started"
            title="Getting started"
            icon="i-lucide-rocket"
          >
            <DocsText>
              Go from a new account to a published collection in five steps.
            </DocsText>

            <DocsSteps :steps="steps" class="pt-2" />
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection
            id="workspaces"
            title="Workspaces"
            icon="i-lucide-building-2"
          >
            <DocsText>
              A workspace holds collections and the people who manage them.
              Every account has a personal workspace; create an organization
              workspace to share collections with your lab or team.
            </DocsText>

            <h3 class="text-highlighted pt-2 text-lg font-semibold">Roles</h3>

            <dl
              class="border-default divide-default divide-y overflow-hidden rounded-xl border"
            >
              <div
                v-for="{ description, role } in roles"
                :key="role"
                class="gap-4 px-5 py-4 sm:flex"
              >
                <dt class="text-highlighted w-28 shrink-0 font-semibold">
                  {{ role }}
                </dt>

                <dd class="text-muted text-sm leading-6">{{ description }}</dd>
              </div>
            </dl>

            <DocsText>
              Everyone in a workspace can view its collections, drafts included.
              To let a member change someone else's collection, add them on its
              Access settings page. Editors can change the draft. Publishers can
              also publish it, change its settings and decide who has access.
              Whoever creates a collection starts as its publisher. Access is
              not credit: list the people behind the work on the Creators page.
            </DocsText>

            <DocsText>
              Every workspace has an Activity page in its settings, where owners
              and admins can see who gave an agent access, joined, left or
              changed roles.
            </DocsText>
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection
            id="collections"
            title="Collections"
            icon="i-lucide-library"
          >
            <DocsText>
              A collection groups outputs that belong together, such as a paper,
              the data behind it and the code that analyzed it. Its type says
              what it is about, and decides how its public page is laid out:
            </DocsText>

            <ul class="grid gap-4 sm:grid-cols-2">
              <li
                v-for="{ color, description, icon, type } in collectionTypes"
                :key="type"
                class="border-default flex gap-4 rounded-xl border p-5"
              >
                <IconTile :icon="icon" :color="color" size="md" />

                <div>
                  <p class="text-highlighted font-semibold">{{ type }}</p>

                  <p class="text-muted mt-1 text-sm leading-6">
                    {{ description }}
                  </p>
                </div>
              </li>
            </ul>

            <DocsText>
              Each collection keeps a draft you can edit freely and a history of
              published versions, with a changelog of what changed between them.
            </DocsText>

            <DocsText>
              The Activity tab shows who changed what, including any agents.
              Only members of the collection's workspace can see it.
            </DocsText>
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection
            id="resources"
            title="Resources"
            icon="i-lucide-file-text"
          >
            <DocsText>
              A resource is a single research output. Give it a title, a type
              and the identifier it has where it is published:
            </DocsText>

            <div
              class="border-default flex gap-4 rounded-xl border p-5 shadow-sm"
            >
              <IconTile v-bind="exampleOutputs.dataset" size="md" />

              <dl class="grid min-w-0 flex-1 gap-4 md:grid-cols-[2fr_1fr_2fr]">
                <div>
                  <dt class="text-muted text-xs">Title</dt>

                  <dd class="text-highlighted mt-1 font-semibold">
                    Survey responses, wave 1
                  </dd>
                </div>

                <div>
                  <dt class="text-muted text-xs">Type</dt>

                  <dd class="mt-1">
                    <UBadge label="Dataset" color="info" variant="subtle" />
                  </dd>
                </div>

                <div>
                  <dt class="text-muted text-xs">Identifier</dt>

                  <dd class="mt-1">
                    <code class="text-highlighted text-sm wrap-anywhere">
                      doi:10.9898/zenodo.1234567
                    </code>
                  </dd>
                </div>
              </dl>
            </div>

            <h3 class="text-highlighted pt-2 text-lg font-semibold">
              Choosing an identifier
            </h3>

            <DocsText>
              It doesn't have to be a DOI. You can choose from more than 700
              types of identifier, from data repositories, scientific databases,
              archives and registries. Some examples:
            </DocsText>

            <ul
              class="border-default divide-default divide-y overflow-hidden rounded-xl border"
            >
              <li
                v-for="row in identifierExamples"
                :key="row.kind"
                class="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[1fr_1.5fr_1fr] sm:items-center sm:gap-4"
              >
                <span
                  class="text-highlighted flex items-center gap-3 font-semibold"
                >
                  <IconTile :icon="row.icon" :color="row.color" />
                  {{ row.kind }}
                </span>

                <span class="text-muted">{{ row.types }}</span>

                <code class="text-muted text-xs wrap-anywhere sm:text-right">
                  {{ row.example }}
                </code>
              </li>
            </ul>

            <DocsText>
              When you add a resource, search the type list for the repository
              or database it is in, or
              <ULink
                to="/identifiers"
                class="text-highlighted font-medium underline underline-offset-4"
                >browse every type</ULink
              >
              first. If an output has several identifiers, use the one its
              publisher or repository asks people to cite. Use a URL only when
              there is nothing else, because ordinary links can break.
            </DocsText>

            <IdentifierCredit />
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection
            id="relations"
            title="Relations"
            icon="i-lucide-git-fork"
          >
            <DocsText>
              Relations turn a list of outputs into a record of how the work
              fits together. They connect resources in the collection to each
              other or to outside work.
            </DocsText>

            <DocsText>
              Each one reads like a sentence, such as "this dataset is a
              supplement to that paper". Add it in one direction only. Some
              common types:
            </DocsText>

            <ul
              class="border-default divide-default divide-y overflow-hidden rounded-xl border"
            >
              <li
                v-for="relation in relationTypes"
                :key="relation.type"
                class="grid gap-2 px-5 py-4 text-sm md:grid-cols-3 md:items-center md:gap-5"
              >
                <div class="flex items-center gap-3">
                  <IconTile
                    :icon="relation.from.icon"
                    :color="relation.from.color"
                  />

                  <span class="text-highlighted font-semibold">
                    {{ relation.from.label }}
                  </span>
                </div>

                <DocsArrow :label="relation.type" />

                <div class="flex items-center gap-3">
                  <IconTile
                    :icon="relation.to.icon"
                    :color="relation.to.color"
                  />

                  <span class="text-highlighted font-semibold">
                    {{ relation.to.label }}
                  </span>
                </div>
              </li>
            </ul>
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection id="publishing" title="Publishing" icon="i-lucide-send">
            <DocsText>
              Publishing turns the current draft into a read-only version that
              appears in the catalog. Every version needs a changelog: write
              your own, or autogenerate one from the changes in the draft.
              Collection settings can do this for you on every version.
            </DocsText>

            <UAlert
              color="warning"
              variant="subtle"
              icon="i-lucide-triangle-alert"
              title="Published versions can't be edited"
              description="To fix a mistake, update the draft and publish a new version."
              :ui="calloutUi"
            />

            <DocsText>A published collection has two kinds of link:</DocsText>

            <ul class="grid gap-4 sm:grid-cols-2">
              <li
                v-for="link in versionLinks"
                :key="link.url"
                class="border-default rounded-xl border p-5"
              >
                <p
                  class="text-highlighted flex items-center gap-2 font-semibold"
                >
                  <UIcon :name="link.icon" class="text-dimmed size-4" />
                  {{ link.title }}
                </p>

                <code
                  class="bg-elevated text-highlighted mt-3 block rounded-lg px-3 py-2 text-sm wrap-anywhere"
                >
                  {{ link.url }}
                </code>

                <p class="text-muted mt-3 text-sm leading-6">
                  {{ link.description }}
                </p>
              </li>
            </ul>

            <DocsVersionsDiagram />

            <h3 class="text-highlighted pt-2 text-lg font-semibold">
              Version names and links
            </h3>

            <DocsText>
              The number in a link isn't the version's name. Your first version
              might be named 2026.11.0 and have a link ending in v42, and the
              next might be 2026.38.0 and v58:
            </DocsText>

            <dl
              class="border-default divide-default divide-y overflow-hidden rounded-xl border"
            >
              <div
                v-for="{ description, example, title } in versionNumbers"
                :key="example"
                class="gap-4 px-5 py-4 sm:flex"
              >
                <dt class="shrink-0 sm:w-44">
                  <code class="text-highlighted font-medium">
                    {{ example }}
                  </code>

                  <span class="text-muted block text-xs">{{ title }}</span>
                </dt>

                <dd class="text-muted mt-2 text-sm leading-6 sm:mt-0">
                  {{ description }}
                </dd>
              </div>
            </dl>

            <DocsText>
              Collections published in the same week can have versions with the
              same name, so include the link when you cite one.
            </DocsText>

            <h3 class="text-highlighted pt-2 text-lg font-semibold">
              How to read a version's name
            </h3>

            <DocsText>
              Names follow calendar versioning, or CalVer for short. That means
              a version is named after the date it was published. SciConnect
              uses the year, the week of that year, and a counter:
            </DocsText>

            <DocsVersionName />

            <DocsText>
              For example, if you published a collection three times in 2026:
            </DocsText>

            <ul
              class="border-default divide-default divide-y overflow-hidden rounded-xl border"
            >
              <li
                v-for="example in versionNameExamples"
                :key="example.name"
                class="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[1fr_1fr_2fr] sm:items-center sm:gap-4"
              >
                <span class="text-muted">{{ example.when }}</span>

                <code class="text-highlighted font-medium">
                  {{ example.name }}
                </code>

                <span class="text-muted">{{ example.description }}</span>
              </li>
            </ul>

            <DocsText>
              Weeks start on Monday and follow the ISO calendar, in UTC. A week
              that spans New Year belongs to the year that has most of its days,
              so a version published on January 1, 2027 is named 2026.53.0.
            </DocsText>

            <h3 class="text-highlighted pt-2 text-lg font-semibold">
              Why versions are named by date
            </h3>

            <DocsText>
              Software often uses semantic versioning, with names like 2.1.0.
              Each number tells people who build on it what to expect from an
              update: whether it could break their code, adds something new or
              only fixes bugs. A collection has no code to break, so those
              numbers would be a matter of opinion. Is adding a dataset a major
              change or a minor one? Each author would answer differently.
            </DocsText>

            <DocsText>
              A date needs no opinion. It tells readers how recent a version is,
              means the same in every collection, and is filled in for you. To
              see what changed, read the version's changelog.
            </DocsText>

            <DocsText>
              This is only about the collection's own versions. Its resources
              keep the version labels they were published with, such as v1.4.0
              for a software release.
            </DocsText>
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection id="agents" title="Agents" icon="i-lucide-bot">
            <DocsText>
              Research keeps moving after you publish: new papers cite your
              data, and software gets new releases. If you use an AI agent or
              have a script of your own, it can help your collections keep up.
              You run it and choose what it looks for; SciConnect gives it
              limited access to your drafts, and a person always decides what is
              published.
            </DocsText>

            <DocsAgentDiagram />

            <DocsSteps :steps="agentSteps" class="py-2" />

            <DocsCode
              label="Example prompt"
              icon="i-lucide-message-square"
              :code="agentPrompt"
            />

            <UButton
              to="/agents.md"
              external
              target="_blank"
              color="neutral"
              variant="outline"
              icon="i-lucide-file-text"
            >
              Agent instructions
            </UButton>

            <h3 class="text-highlighted pt-2 text-lg font-semibold">
              What agents can do
            </h3>

            <div
              class="border-default divide-default grid divide-y rounded-xl border sm:grid-cols-2 sm:divide-x sm:divide-y-0"
            >
              <div
                v-for="access in agentAccess"
                :key="access.title"
                class="p-5"
              >
                <p class="text-highlighted font-semibold">{{ access.title }}</p>

                <ul class="text-muted mt-3 space-y-2 text-sm">
                  <li
                    v-for="item in access.items"
                    :key="item"
                    class="flex gap-2"
                  >
                    <UIcon
                      :name="access.icon"
                      class="mt-0.5 size-4 shrink-0"
                      :class="access.color"
                    />
                    {{ item }}
                  </li>
                </ul>
              </div>
            </div>

            <DocsText>
              An agent acts as the person who created its token, and stops
              working if that person loses access.
            </DocsText>

            <UAlert
              color="warning"
              variant="subtle"
              icon="i-lucide-triangle-alert"
              title="Agents and people share one draft"
              description="Discarding a draft removes everyone's unpublished changes, not just the agent's. Agents can also make mistakes, so check new resources before you publish."
              :ui="calloutUi"
            />
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection id="api" title="API" icon="i-lucide-braces">
            <DocsText>
              Scripts and agents can read every published collection, without an
              account or a token. Search the catalog, or get a version as JSON,
              DataCite or RO-Crate. Drafts aren't included.
            </DocsText>

            <DocsText>
              The API page lists every endpoint, and lets you send requests and
              see the answers.
            </DocsText>

            <UButton
              to="/docs/api"
              color="neutral"
              variant="outline"
              trailing-icon="i-lucide-arrow-right"
            >
              Explore the API
            </UButton>
          </DocsSection>

          <USeparator type="dashed" />

          <DocsSection id="faq" title="FAQ" icon="i-lucide-circle-help">
            <UAccordion
              :items="faq"
              class="border-default rounded-xl border px-5"
              :ui="{ body: 'text-muted leading-6' }"
            />
          </DocsSection>

          <UPageCTA
            title="Still have questions?"
            description="Send us a note and the team will get back to you."
            variant="subtle"
            :links="[
              {
                label: 'Send feedback',
                to: '/feedback',
                icon: 'i-lucide-message-square',
              },
              {
                label: 'Browse the catalog',
                to: '/view',
                color: 'neutral',
                variant: 'outline',
              },
            ]"
          />
        </UPageBody>
      </UPage>
    </UContainer>
  </div>
</template>
