<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Docs",
  description:
    "What SciConnect is for, and how to group, connect and publish your research outputs with it.",
});

const sections = [
  { id: "overview", label: "What is SciConnect?", icon: "i-lucide-compass" },
  { id: "getting-started", label: "Getting started", icon: "i-lucide-rocket" },
  { id: "workspaces", label: "Workspaces", icon: "i-lucide-building-2" },
  { id: "collections", label: "Collections", icon: "i-lucide-library" },
  { id: "resources", label: "Resources", icon: "i-lucide-file-text" },
  { id: "relations", label: "Relations", icon: "i-lucide-git-fork" },
  { id: "publishing", label: "Publishing", icon: "i-lucide-send" },
  { id: "agents", label: "Agents", icon: "i-lucide-bot" },
  { id: "api", label: "API", icon: "i-lucide-braces" },
  { id: "faq", label: "FAQ", icon: "i-lucide-circle-help" },
];

const navItems: NavigationMenuItem[] = sections.map((section) => ({
  label: section.label,
  icon: section.icon,
  to: `#${section.id}`,
}));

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
  },
  {
    type: "Person",
    description: "One researcher's work across projects.",
  },
  {
    type: "Organization",
    description: "The outputs and people of a lab, group or institution.",
  },
  {
    type: "Other",
    description: "Anything that doesn't fit the other types.",
  },
];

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
      "In your workspace's settings, open Agents and add one. Choose the collections it can edit and when its access ends. The token is shown only once.",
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
      "Collection admins get a notification when the agent is done. Changes it made are labeled in the draft, where you can compare edits with the published version and see warnings for identifiers that couldn't be found. Fix or remove anything wrong, then publish.",
  },
];

const apiEndpoints = [
  {
    path: "/api/v1/collections",
    description:
      "Search the catalog. Filter with q, type, keyword, license and org; page with page and pageSize.",
  },
  {
    path: "/api/v1/collections/{id}",
    description: "A published version, with its resources and relations.",
  },
  {
    path: "/api/v1/collections/{id}/datacite",
    description: "The same version as a DataCite JSON record.",
  },
  {
    path: "/api/v1/collections/{id}/datacite.xml",
    description: "The same DataCite record as XML.",
  },
  {
    path: "/api/v1/collections/{id}/ro-crate",
    description: "The same version as RO-Crate 1.3 linked data.",
  },
];

// Labels and examples from app/assets/json/prefix.json
const identifierExamples = [
  {
    kind: "Papers and books",
    types: "DOI, arXiv, PubMed, ISBN",
    example: "arxiv:0807.4956v1",
  },
  {
    kind: "Datasets",
    types: "DOI, Gene Expression Omnibus, BioProject",
    example: "geo:GDS1234",
  },
  {
    kind: "Database records",
    types: "UniProt, Protein Data Bank, NCBI Gene, ChEBI",
    example: "uniprot:P0DP23",
  },
  {
    kind: "Software",
    types: "GitHub, PyPI, Software Heritage",
    example: "pypi:numpy",
  },
  {
    kind: "Clinical trials",
    types: "ClinicalTrials.gov",
    example: "clinicaltrials:NCT00222573",
  },
  {
    kind: "Materials and samples",
    types: "RRID, Addgene, IGSN",
    example: "addgene:50943",
  },
  {
    kind: "People and organizations",
    types: "ORCID, ROR",
    example: "ror:03yrm5c26",
  },
];

const relationTypes = [
  {
    type: "IsSupplementTo",
    example: "A dataset that supplements a paper",
  },
  {
    type: "IsDerivedFrom",
    example: "A cleaned dataset derived from raw data",
  },
  {
    type: "References",
    example: "A paper that references a software package",
  },
  {
    type: "IsNewVersionOf",
    example: "Version 2 of a model replacing version 1",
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
    label: "Can I move a collection to another workspace?",
    content:
      "Yes, if you are an owner or admin of its workspace and belong to the other one. Start from the collection's settings. If you aren't an owner or admin of the destination, one of them has to approve the move.",
  },
  {
    label: "What identifiers are supported?",
    content:
      "More than 700 types, from data repositories, scientific databases, archives and registries. They include DOI, arXiv, PubMed, GitHub, UniProt, Protein Data Bank and ClinicalTrials.gov. The list comes from the identifiers.org registry. You can use a URL for anything that has no other identifier.",
  },
];
</script>

<template>
  <UContainer>
    <UPage>
      <template #left>
        <UPageAside>
          <UNavigationMenu :items="navItems" orientation="vertical" highlight />
        </UPageAside>
      </template>

      <UPageHeader
        title="Documentation"
        description="What SciConnect is for, and how to group, connect and publish your research outputs with it."
        headline="Guides"
      />

      <UPageBody>
        <div class="grid gap-4 sm:grid-cols-3">
          <UPageCard
            v-for="link in quickLinks"
            :key="link.title"
            :title="link.title"
            :description="link.description"
            :icon="link.icon"
            :to="link.to"
            variant="subtle"
          />
        </div>

        <section id="overview" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">What is SciConnect?</h2>

          <p class="text-muted mb-4">
            The outputs of one study usually end up in different places: the
            paper with a journal, the data in a repository, the code on GitHub.
            Each can be found on its own, but how they fit together is easily
            lost.
          </p>

          <p class="text-muted mb-4">
            SciConnect records those connections. You group related outputs into
            a collection, describe how they relate, and publish it as a version
            others can find, explore and cite. The same record is available to
            software in standard formats.
          </p>

          <dl class="mb-4 grid gap-4 sm:grid-cols-2">
            <div
              v-for="concept in concepts"
              :key="concept.term"
              class="border-default rounded-lg border p-4"
            >
              <dt class="font-medium">{{ concept.term }}</dt>

              <dd class="text-muted mt-1 text-sm">
                {{ concept.description }}
              </dd>
            </div>
          </dl>

          <UAlert
            color="info"
            variant="subtle"
            icon="i-lucide-info"
            title="SciConnect doesn't replace your repository"
            description="Papers, data and code stay where they are published. A collection points to them by their identifiers."
          />
        </section>

        <USeparator />

        <section id="getting-started" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Getting started</h2>

          <p class="text-muted mb-6">
            Go from a new account to a published collection in five steps.
          </p>

          <ol class="flex flex-col gap-4">
            <li
              v-for="(step, index) in steps"
              :key="step.title"
              class="flex gap-4"
            >
              <span
                class="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
              >
                {{ index + 1 }}
              </span>

              <div>
                <p class="font-medium">{{ step.title }}</p>

                <p class="text-muted text-sm">{{ step.description }}</p>
              </div>
            </li>
          </ol>
        </section>

        <USeparator />

        <section id="workspaces" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Workspaces</h2>

          <p class="text-muted mb-4">
            A workspace holds collections and the people who manage them. Every
            account has a personal workspace; create an organization workspace
            to share collections with your lab or team.
          </p>

          <UAlert
            color="info"
            variant="subtle"
            icon="i-lucide-info"
            title="Roles"
            description="Owners and admins can invite people, and can edit and publish every collection. Only owners can change the workspace's details and choose its admins. Members can see every collection and create their own."
          />

          <p class="text-muted mt-4">
            To let a member work on someone else's collection, add them to its
            team. Editors can change the draft; collection admins can also
            publish it and change its settings. Whoever creates a collection
            starts as its admin.
          </p>

          <p class="text-muted mt-4">
            Every workspace has an Activity page in its settings, where owners
            and admins can see who gave an agent access, joined, left or changed
            roles.
          </p>
        </section>

        <USeparator />

        <section id="collections" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Collections</h2>

          <p class="text-muted">
            A collection groups outputs that belong together, such as a paper,
            the data behind it and the code that analyzed it. Its type says what
            it is about, and decides how its public page is laid out:
          </p>

          <ul class="text-muted mt-4 list-disc space-y-1 pl-5">
            <li v-for="{ description, type } in collectionTypes" :key="type">
              <span class="text-default font-medium">{{ type }}:</span>
              {{ description }}
            </li>
          </ul>

          <p class="text-muted mt-4">
            Each collection keeps a draft you can edit freely and a history of
            published versions, with a changelog of what changed between them.
          </p>

          <p class="text-muted mt-4">
            The Activity tab shows who changed what, including any agents. Only
            members of the collection's workspace can see it. Entries older than
            a year may be removed.
          </p>
        </section>

        <USeparator />

        <section id="resources" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Resources</h2>

          <p class="text-muted mb-4">
            A resource is a single research output. Give it a title, a type and
            the identifier it has where it is published:
          </p>

          <pre
            class="bg-elevated overflow-x-auto rounded-lg p-4 text-sm"
          ><code>Title:       Survey responses, wave 1
Type:        Dataset
Identifier:  doi:10.9898/zenodo.1234567</code></pre>

          <h3 class="mt-6 mb-2 text-lg font-semibold">
            Choosing an identifier
          </h3>

          <p class="text-muted mb-4">
            It doesn't have to be a DOI. You can choose from more than 700 types
            of identifier, from data repositories, scientific databases,
            archives and registries. Some examples:
          </p>

          <div class="border-default mb-4 overflow-x-auto rounded-lg border">
            <table class="w-full text-left text-sm">
              <thead class="bg-elevated">
                <tr>
                  <th class="px-4 py-2 font-medium">For</th>

                  <th class="px-4 py-2 font-medium">Types include</th>

                  <th class="px-4 py-2 font-medium">Example</th>
                </tr>
              </thead>

              <tbody>
                <tr
                  v-for="row in identifierExamples"
                  :key="row.kind"
                  class="border-default border-t"
                >
                  <td class="px-4 py-2">{{ row.kind }}</td>

                  <td class="text-muted px-4 py-2">{{ row.types }}</td>

                  <td class="px-4 py-2 font-mono">{{ row.example }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p class="text-muted">
            When you add a resource, search the type list for the repository or
            database it is in. The types come from the
            <ULink
              to="https://registry.identifiers.org/registry"
              target="_blank"
              class="text-primary"
              >identifiers.org registry</ULink
            >. If an output has several identifiers, use the one its publisher
            or repository asks people to cite. Use a URL only when there is
            nothing else, because ordinary links can break.
          </p>
        </section>

        <USeparator />

        <section id="relations" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Relations</h2>

          <p class="text-muted mb-4">
            Relations turn a list of outputs into a record of how the work fits
            together. They connect resources in the collection to each other or
            to outside work. Add each one in a single direction; the reverse is
            worked out for you. Some common types:
          </p>

          <div class="border-default overflow-hidden rounded-lg border">
            <table class="w-full text-left text-sm">
              <thead class="bg-elevated">
                <tr>
                  <th class="px-4 py-2 font-medium">Relation</th>

                  <th class="px-4 py-2 font-medium">Example</th>
                </tr>
              </thead>

              <tbody>
                <tr
                  v-for="relation in relationTypes"
                  :key="relation.type"
                  class="border-default border-t"
                >
                  <td class="px-4 py-2 font-mono">{{ relation.type }}</td>

                  <td class="text-muted px-4 py-2">{{ relation.example }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <USeparator />

        <section id="publishing" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Publishing</h2>

          <p class="text-muted mb-4">
            Publishing turns the current draft into a numbered, read-only
            version that appears in the catalog. Every version needs a
            changelog: write your own, or autogenerate one from the changes in
            the draft. Collection settings can do this for you on every version.
          </p>

          <UAlert
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Published versions can't be edited"
            description="To fix a mistake, update the draft and publish a new version."
          />

          <p class="text-muted mt-4">
            A published collection has two kinds of link. Use the version's link
            to cite exactly what you saw, and the collection's link to point
            people to whatever is newest:
          </p>

          <pre
            class="bg-elevated mt-4 overflow-x-auto rounded-lg p-4 text-sm"
          ><code>sciconnect.io/view/v42   this version, which never changes
sciconnect.io/view/c7    the latest version of the collection</code></pre>
        </section>

        <USeparator />

        <section id="agents" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Agents</h2>

          <p class="text-muted mb-6">
            Research keeps moving after you publish: new papers cite your data,
            and software gets new releases. If you use an AI agent or have a
            script of your own, it can help your collections keep up. You run it
            and choose what it looks for; SciConnect gives it limited access to
            your drafts, and a person always decides what is published.
          </p>

          <ol class="mb-6 flex flex-col gap-4">
            <li
              v-for="(step, index) in agentSteps"
              :key="step.title"
              class="flex gap-4"
            >
              <span
                class="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
              >
                {{ index + 1 }}
              </span>

              <div>
                <p class="font-medium">{{ step.title }}</p>

                <p class="text-muted text-sm">{{ step.description }}</p>
              </div>
            </li>
          </ol>

          <p class="text-muted mb-4">For example, you could tell your agent:</p>

          <pre
            class="bg-elevated mb-4 overflow-x-auto rounded-lg p-4 text-sm whitespace-pre-wrap"
          ><code>Read https://sciconnect.io/agents.md and follow it. Your token is in
the SCICONNECT_TOKEN environment variable. Find papers from the last
month that cite the datasets in my collection, and add them.</code></pre>

          <UButton
            to="/agents.md"
            external
            target="_blank"
            color="neutral"
            variant="outline"
            icon="i-lucide-file-text"
            class="mb-6"
          >
            Agent instructions
          </UButton>

          <UAlert
            color="info"
            variant="subtle"
            icon="i-lucide-circle-check"
            title="What agents can do"
            description="Agents can add, edit and remove resources and relations in a draft. An agent acts as the person who created its token, and stops working if that person loses access."
            class="mb-4"
          />

          <UAlert
            color="info"
            variant="subtle"
            icon="i-lucide-ban"
            title="What agents can't do"
            description="Agents can't publish, delete collections, or change settings and members."
            class="mb-4"
          />

          <UAlert
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Agents and people share one draft"
            description="Discarding a draft removes everyone's unpublished changes, not just the agent's. Agents can also make mistakes, so check new resources before you publish."
          />
        </section>

        <USeparator />

        <section id="api" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">API</h2>

          <p class="text-muted mb-4">
            Scripts and agents can read every published collection, without an
            account or a token. Drafts and private collections aren't included.
          </p>

          <div class="border-default mb-4 overflow-x-auto rounded-lg border">
            <table class="w-full text-left text-sm">
              <thead class="bg-elevated">
                <tr>
                  <th class="px-4 py-2 font-medium">GET</th>

                  <th class="px-4 py-2 font-medium">Returns</th>
                </tr>
              </thead>

              <tbody>
                <tr
                  v-for="endpoint in apiEndpoints"
                  :key="endpoint.path"
                  class="border-default border-t"
                >
                  <td class="px-4 py-2 font-mono">{{ endpoint.path }}</td>

                  <td class="text-muted px-4 py-2">
                    {{ endpoint.description }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p class="text-muted mb-4">
            An id is the last part of a collection's public link: one starting
            with c is always the latest version, and one starting with v never
            changes version. For example:
          </p>

          <pre
            class="bg-elevated mb-4 overflow-x-auto rounded-lg p-4 text-sm"
          ><code>curl "https://sciconnect.io/api/v1/collections?q=climate&amp;pageSize=10"</code></pre>

          <p class="text-muted mb-6">
            You can make 120 requests a minute. Past that, wait for the number
            of seconds in the Retry-After header. Collection pages also carry
            schema.org metadata and link to these records.
          </p>

          <UButton
            to="/api/v1/openapi.json"
            external
            target="_blank"
            color="neutral"
            variant="outline"
            icon="i-lucide-file-json"
          >
            OpenAPI description
          </UButton>
        </section>

        <USeparator />

        <section id="faq" class="scroll-mt-24">
          <h2 class="mb-4 text-2xl font-semibold">FAQ</h2>

          <UAccordion :items="faq" />
        </section>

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
</template>
