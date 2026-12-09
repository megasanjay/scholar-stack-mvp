<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@nuxt/ui";

const open = ref(false);

// Loaded when the palette opens, so pages don't pay for it up front
const {
  data,
  pending,
  refresh: refreshSearch,
} = useLazyFetch("/api/search", {
  immediate: false,
  server: false,
});

watch(open, (isOpen) => {
  if (isOpen) refreshSearch();
});

const pageItems: CommandPaletteItem[] = [
  { icon: "i-lucide-layout-dashboard", label: "Dashboard", to: "/dashboard" },
  { icon: "i-lucide-inbox", label: "Inbox", to: "/inbox" },
  { icon: "i-lucide-library", label: "Catalog", to: "/view" },
  { icon: "i-lucide-book-open", label: "Documentation", to: "/docs" },
  { icon: "i-lucide-message-square", label: "Feedback", to: "/feedback" },
  { icon: "i-lucide-user", label: "Profile", to: "/profile" },
];

const groups = computed<CommandPaletteGroup<CommandPaletteItem>[]>(() => {
  const workspaces = data.value?.workspaces ?? [];
  const collections = data.value?.collections ?? [];
  const resources = data.value?.resources ?? [];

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
          src: `https://api.dicebear.com/9.x/identicon/svg?seed=${workspace.id}`,
        },
        label: workspace.title,
        to: `/dashboard/workspaces/${workspace.id}`,
      })),
      label: "Workspaces",
    },
    {
      id: "collections",
      items: collections.map((collection) => ({
        avatar: {
          src: `https://api.dicebear.com/9.x/shapes/svg?seed=${collection.id}`,
        },
        label: collection.title,
        // Collections shared directly with the user can sit in a workspace
        // they aren't a member of
        suffix:
          workspaceTitles.get(collection.workspaceId) ?? "Shared with you",
        to: `/dashboard/collections/${collection.id}`,
      })),
      label: "Collections",
    },
    {
      id: "resources",
      items: resources.map((resource) => ({
        icon: "i-lucide-file-text",
        label: resource.title,
        suffix: resource.collectionTitle,
        to: `/dashboard/collections/${resource.collectionId}/resources/${resource.id}`,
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
    aria-label="Search"
    class="text-muted"
    @click="open = true"
  >
    <span class="hidden lg:inline">Search...</span>

    <template #trailing>
      <div class="hidden items-center gap-0.5 lg:flex">
        <UKbd value="meta" variant="subtle" />

        <UKbd value="k" variant="subtle" />
      </div>
    </template>
  </UButton>

  <UDashboardSearch
    v-model:open="open"
    :groups="groups"
    :loading="pending"
    placeholder="Search workspaces, collections and resources..."
  />
</template>
