<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "settings",
});

const route = useRoute();

const { workspaceid } = route.params as { workspaceid: string };

const { data: workspace } = await useFetch(`/api/workspaces/${workspaceid}`, {
  key: `workspace-${workspaceid}`,
});

useSeoMeta({
  title: () =>
    workspace.value?.title ? `Settings · ${workspace.value.title}` : "Settings",
});

const basePath = `/workspaces/${workspaceid}/settings`;

const navItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "General",
    icon: "i-lucide-settings",
    to: basePath,
    exact: true,
  },
  {
    label: "Hidden collections",
    icon: "i-lucide-eye-off",
    to: `${basePath}/hidden-collections`,
    badge: workspace.value?.hiddenCollectionsCount || undefined,
  },
  {
    label: "Agents",
    icon: "i-lucide-bot",
    to: `${basePath}/agents`,
  },
  // Only owners and admins can accept or decline move requests
  ...(workspace.value?.role === "member"
    ? []
    : [
        {
          label: "Move requests",
          icon: "i-lucide-folder-input",
          to: `${basePath}/move-requests`,
          badge: workspace.value?.pendingMoveRequestsCount || undefined,
        },
      ]),
  // Only owners and admins can see it
  ...(workspace.value?.role === "member"
    ? []
    : [
        {
          label: "Activity",
          icon: "i-lucide-activity",
          to: `${basePath}/activity`,
        },
      ]),
]);
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Settings"
        description="Manage details and collections for this workspace."
        :ui="{ root: 'border-b-0' }"
      />

      <UPageBody>
        <div class="flex flex-col gap-8 md:flex-row md:items-start">
          <aside class="shrink-0 md:sticky md:top-24 md:w-56">
            <UNavigationMenu
              :items="navItems"
              aria-label="Settings"
              orientation="vertical"
              color="neutral"
              highlight
              class="hidden md:flex"
            />

            <UNavigationMenu
              :items="navItems"
              aria-label="Settings"
              orientation="horizontal"
              color="neutral"
              highlight
              class="-mx-2 overflow-x-auto border-b border-(--ui-border) md:hidden"
            />
          </aside>

          <div class="min-w-0 flex-1">
            <SkeletonBoundary nested><NuxtPage /></SkeletonBoundary>
          </div>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
