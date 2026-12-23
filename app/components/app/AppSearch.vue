<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@nuxt/ui";
import { refDebounced } from "@vueuse/core";

const open = ref(false);
const searchTerm = ref("");
const resourceQuery = refDebounced(
  computed(() => searchTerm.value.trim().slice(0, 200)),
  200,
);

// Loaded when the palette opens, so pages don't pay for it up front
const {
  data,
  pending,
  refresh: refreshSearch,
} = useLazyFetch("/api/search", {
  immediate: false,
  server: false,
});

// There can be too many resources to load them all, so the server searches them
const {
  data: foundResources,
  pending: resourcesPending,
  refresh: refreshResources,
} = useLazyFetch("/api/search/resources", {
  immediate: false,
  key: "app-search-resources",
  query: { q: resourceQuery },
  server: false,
  watch: false,
});

watch(open, (isOpen) => {
  if (!isOpen) return;

  refreshSearch();

  // The last search can still be there
  if (resourceQuery.value) refreshResources();
});

watch(resourceQuery, (q) => {
  if (q) refreshResources();
});

const pageItems: CommandPaletteItem[] = [
  { icon: "i-lucide-layout-dashboard", label: "Dashboard", to: "/dashboard" },
  { icon: "i-lucide-inbox", label: "Inbox", to: "/inbox" },
  { icon: "i-lucide-library", label: "Catalog", to: "/view" },
  { icon: "i-lucide-user", label: "Profile", to: "/profile" },
];

const groups = computed<CommandPaletteGroup<CommandPaletteItem>[]>(() => {
  const workspaces = data.value?.workspaces ?? [];
  const collections = data.value?.collections ?? [];
  const resources = searchTerm.value.trim() ? (foundResources.value ?? []) : [];

  const workspaceTitles = new Map(workspaces.map((w) => [w.id, w.title]));

  return [
    {
      id: "pages",
      items: pageItems,
      label: "Go to",
    },
    {
      id: "workspaces",
      items: workspaces.map((workspace) => ({
        avatar: {
          alt: "",
          src: entityAvatarUrl(workspace.id, workspace.imageUrl),
          class: "rounded-md bg-transparent",
        },
        label: workspace.title,
        to: `/workspaces/${workspace.id}`,
      })),
      label: "Workspaces",
    },
    {
      id: "collections",
      items: collections.map((collection) => ({
        avatar: {
          alt: "",
          src: entityAvatarUrl(collection.id, collection.imageUrl),
          class: "rounded-md bg-transparent",
        },
        label: collection.title,
        // Collections shared directly with the user can sit in a workspace
        // they aren't a member of
        suffix:
          workspaceTitles.get(collection.workspaceId) ?? "Shared with you",
        to: `/collections/${collection.id}`,
      })),
      label: "Collections",
    },
    {
      id: "resources",
      // Already filtered by the server
      ignoreFilter: true,
      items: resources.map((resource) => ({
        avatar: {
          alt: "",
          src: entityAvatarUrl(resource.id),
          class: "rounded-md bg-transparent",
        },
        label: resource.title,
        suffix: resource.collectionTitle,
        to: `/collections/${resource.collectionId}/resources/${resource.id}`,
      })),
      label: "Resources",
    },
  ];
});
</script>

<template>
  <UButton
    icon="i-lucide-search"
    color="neutral"
    variant="outline"
    class="text-muted"
    @click="open = true"
  >
    <span class="sr-only lg:not-sr-only">Search...</span>

    <template #trailing>
      <div class="hidden items-center gap-0.5 lg:flex">
        <UKbd value="meta" variant="subtle" />

        <UKbd value="k" variant="subtle" />
      </div>
    </template>
  </UButton>

  <UDashboardSearch
    v-model:open="open"
    v-model:search-term="searchTerm"
    :groups="groups"
    :loading="pending || resourcesPending"
    placeholder="Search workspaces, collections and resources..."
  />
</template>
