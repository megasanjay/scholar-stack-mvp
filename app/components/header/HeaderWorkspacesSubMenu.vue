<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();

const { workspaceid } = route.params as { workspaceid: string };

const basePath = `/workspaces/${workspaceid}`;

const leftNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Overview",
    to: basePath,
    icon: "i-lucide-layout-dashboard",
    active: route.path === basePath,
  },
  {
    label: "Team",
    to: `${basePath}/team`,
    icon: "i-lucide-users",
    active: route.path.startsWith(`${basePath}/team`),
  },
]);

const rightNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Settings",
    to: `${basePath}/settings`,
    icon: "i-lucide-settings",
    active: route.path.startsWith(`${basePath}/settings`),
  },
]);
</script>

<template>
  <div
    class="flex [scrollbar-width:none] items-center justify-between gap-4 overflow-x-auto [&::-webkit-scrollbar]:hidden"
  >
    <UNavigationMenu
      :items="leftNavItems"
      highlight
      color="neutral"
      class="z-0"
    />

    <UNavigationMenu :items="rightNavItems" highlight color="neutral" />
  </div>
</template>
