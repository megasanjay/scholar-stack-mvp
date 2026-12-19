<script setup lang="ts">
definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Home",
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

const features = [
  {
    title: "Collections",
    description:
      "Group the papers, datasets, code and protocols behind a project into one place that tells the whole story.",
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
    title: "Persistent identifiers",
    description:
      "Every published version gets a stable link that can be cited, shared and resolved for years to come.",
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
    title: "Gather",
    description:
      "Start a collection and add resources by DOI, URL or other identifier.",
    icon: "i-lucide-plus",
  },
  {
    title: "Connect",
    description:
      "Link resources to each other and to outside work with typed relations.",
    icon: "i-lucide-link",
  },
  {
    title: "Publish",
    description: "Release a versioned, citable snapshot to the public catalog.",
    icon: "i-lucide-rocket",
  },
];

// Agents are the user's own: SciConnect has no AI built in. Only list what they
// can do through the API (see dev/mermaid/17-agent-access.md)
const agentFeatures = [
  {
    title: "Gather outputs",
    description:
      "Ask your agent to find a project's papers, datasets and code, and add them to a draft.",
    icon: "i-lucide-search",
  },
  {
    title: "Suggest connections",
    description:
      "It can add relations between outputs, such as which paper cites or supplements which dataset.",
    icon: "i-lucide-git-fork",
  },
  {
    title: "You review and publish",
    description:
      "An agent's changes are labeled in the draft, and only people can publish.",
    icon: "i-lucide-user-check",
  },
];

const previewResources = [
  {
    seed: "preview-paper",
    title: "Single-cell atlas of the human retina",
    type: "Journal article",
    icon: "i-lucide-file-text",
  },
  {
    seed: "preview-dataset",
    title: "scRNA-seq count matrices (v2)",
    type: "Dataset",
    icon: "i-lucide-database",
  },
  {
    seed: "preview-code",
    title: "Analysis notebooks and pipeline",
    type: "Software",
    icon: "i-lucide-code",
  },
];

// Demo placeholders: replace the university logos with real users before launch
const logos = [
  {
    src: "https://raw.githubusercontent.com/fairdataihub/logo/refs/heads/main/SVG/05_Main_Logo_W_Stacked_Text/Main-Logo-Black-Stroke-Transparent.svg",
    alt: "FAIR Data Innovations Hub",
  },
  {
    src: "https://lirp.cdn-website.com/5209b07d/dms3rep/multi/opt/logo-356w.png",
    alt: "California Medical Innovations Institute",
  },
  {
    src: "https://3dtholdings.com/wp-content/uploads/2018/03/acculab-logo.png",
    alt: "AccuLab",
  },
  {
    src: "https://3dtholdings.com/wp-content/themes/3dt-holdings/assets/images/logo.png",
    alt: "3DT Holdings",
  },
  {
    src: "https://upload.wikimedia.org/wikipedia/commons/c/cc/University_of_California%2C_San_Diego_logo.svg",
    alt: "UC San Diego",
  },
  {
    src: "https://upload.wikimedia.org/wikipedia/commons/a/a9/Stanford_wordmark_%282012%29.svg",
    alt: "Stanford University",
  },
  {
    src: "https://upload.wikimedia.org/wikipedia/commons/6/62/University_of_California%2C_San_Francisco_logo.svg",
    alt: "UC San Francisco",
  },
  {
    src: "https://upload.wikimedia.org/wikipedia/commons/5/5d/MIT_logo_2003-2023.svg",
    alt: "Massachusetts Institute of Technology",
  },
  {
    src: "https://upload.wikimedia.org/wikipedia/commons/7/70/Harvard_University_logo.svg",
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
        :links="heroLinks"
        :ui="{ container: 'lg:py-28', title: 'text-balance' }"
      >
        <template #headline>
          <UBadge
            label="Research outputs, connected"
            icon="i-lucide-sparkles"
            color="primary"
            variant="subtle"
            class="rounded-full"
          />
        </template>

        <template #title>
          Creating the
          <span
            class="bg-gradient-to-r from-amber-500 to-pink-500 bg-clip-text text-transparent"
          >
            connections that matter
          </span>
        </template>

        <template #description>
          SciConnect brings papers, datasets, code and the people behind them
          into versioned collections, so the links between research outputs are
          as easy to find as the outputs themselves.
        </template>

        <!-- Product preview -->
        <div class="relative">
          <div
            class="from-primary/20 absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br to-amber-400/20 blur-2xl"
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
                <UAvatar
                  :src="entityAvatarUrl(resource.seed)"
                  size="sm"
                  class="shrink-0 rounded-[25%] bg-transparent"
                />

                <div class="min-w-0 flex-1">
                  <p class="text-highlighted truncate text-sm font-medium">
                    {{ resource.title }}
                  </p>

                  <p class="text-muted flex items-center gap-1 text-xs">
                    <UIcon :name="resource.icon" class="size-3.5" />
                    {{ resource.type }}
                  </p>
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
          <Vue3Marquee clone pause-on-hover :duration="30">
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

    <!-- Features -->
    <UPageSection
      headline="Features"
      title="Everything your research outputs need to travel together"
      description="Built around the FAIR principles, so your work stays findable, accessible, interoperable and reusable."
      :features="features"
      :ui="{ title: 'text-balance' }"
    />

    <!-- How it works -->
    <UPageSection
      headline="How it works"
      title="From scattered links to a citable record"
      class="bg-elevated/40 border-default border-y"
    >
      <ol class="grid gap-6 sm:grid-cols-3">
        <li
          v-for="(step, index) in steps"
          :key="step.title"
          class="border-default bg-default relative rounded-2xl border p-6"
        >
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

    <!-- Agents -->
    <UPageSection
      headline="Agents"
      title="Get help keeping collections up to date"
      description="Already use an AI agent or a script? Give it access to the collections you choose, and let it do some of the legwork."
      :features="agentFeatures"
      :links="[
        {
          label: 'How agents work',
          to: '/docs#agents',
          color: 'neutral',
          variant: 'subtle',
          trailingIcon: 'i-lucide-arrow-right',
        },
      ]"
      :ui="{ title: 'text-balance' }"
    />

    <!-- Call to action -->
    <UPageSection>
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
    </UPageSection>
  </div>
</template>
