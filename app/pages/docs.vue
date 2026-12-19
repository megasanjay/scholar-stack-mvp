<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Docs",
  description:
    "Learn how to organize, describe and publish your research outputs with SciConnect.",
});

const sections = [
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

const steps = [
  {
    title: "Create an account",
    description:
      "Sign up with your email address. A personal workspace is created for you automatically.",
  },
  {
    title: "Create a collection",
    description:
      "From your dashboard, pick a workspace and create a new collection for a project or paper.",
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
      "Review the changelog and publish a version. Published collections appear in the catalog.",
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
      "Yes. Workspace admins can request a move from the collection settings; an admin of the destination workspace must approve it.",
  },
  {
    label: "What identifiers are supported?",
    content:
      "DOIs, URLs, arXiv IDs, PubMed IDs and other common persistent identifiers. Use the most stable identifier available for each resource.",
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
        description="Everything you need to organize, describe and publish your research outputs with SciConnect."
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
            description="Workspace owners and admins can invite members, change roles and manage settings. Members can create and edit collections."
          />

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
            A collection groups the outputs of one project: the paper, the data
            behind it, the code that analyzed it. Each collection keeps a draft
            you can edit freely and a history of published versions, with a
            changelog of what changed between them.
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
            a persistent identifier so others can find it:
          </p>

          <pre
            class="bg-elevated overflow-x-auto rounded-lg p-4 text-sm"
          ><code>Title:       Survey responses, wave 1
Type:        Dataset
Identifier:  doi:10.9898/zenodo.1234567</code></pre>
        </section>

        <USeparator />

        <section id="relations" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Relations</h2>

          <p class="text-muted mb-4">
            Relations explain how resources connect, inside the collection or to
            outside work. Some common types:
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
        </section>

        <USeparator />

        <section id="agents" class="scroll-mt-24">
          <h2 class="mb-2 text-2xl font-semibold">Agents</h2>

          <p class="text-muted mb-6">
            If you use an AI agent or have a script of your own, it can keep
            your collections up to date. You run it and choose what it looks
            for; SciConnect gives it limited access to your drafts.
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
