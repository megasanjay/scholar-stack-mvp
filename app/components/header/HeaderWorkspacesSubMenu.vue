<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useHeaderRoute();

const { workspaceid } = route.value.params as { workspaceid: string };

const basePath = `/workspaces/${workspaceid}`;

const leftNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Overview",
    to: basePath,
    icon: "i-lucide-layout-dashboard",
    active: route.value.path === basePath,
  },
  {
    label: "Team",
    to: `${basePath}/team`,
    icon: "i-lucide-users",
    active: route.value.path.startsWith(`${basePath}/team`),
  },
]);

const rightNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Settings",
    to: `${basePath}/settings`,
    icon: "i-lucide-settings",
    active: route.value.path.startsWith(`${basePath}/settings`),
  },
]);
</script>

<template>
  <div
    class="flex [scrollbar-width:none] items-center justify-between gap-4 overflow-x-auto [&::-webkit-scrollbar]:hidden"
  >
    <UNavigationMenu
      :items="leftNavItems"
      aria-label="Workspace"
      highlight
      color="neutral"
      class="z-0"
    />

    <UNavigationMenu
      :items="rightNavItems"
      aria-label="Workspace management"
      highlight
      color="neutral"
    />
  </div>
</template>
