<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useHeaderRoute();

const { collectionid } = route.value.params as { collectionid: string };

const basePath = `/collections/${collectionid}`;

const isActive = (path: string) =>
  route.value.path.startsWith(`${basePath}${path}`);

const leftNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Overview",
    to: basePath,
    icon: "i-lucide-layout-dashboard",
    active: route.value.path === basePath,
  },
  {
    label: "Resources",
    to: `${basePath}/resources`,
    icon: "i-lucide-layers",
    active: isActive("/resources"),
  },
  {
    label: "Relations",
    to: `${basePath}/relations`,
    icon: "i-lucide-git-fork",
    active: isActive("/relations"),
  },
  {
    label: "Creators",
    to: `${basePath}/creators`,
    icon: "i-lucide-users",
    active: isActive("/creators"),
  },
  {
    label: "Changelog",
    to: `${basePath}/changelog`,
    icon: "i-lucide-history",
    active: isActive("/changelog"),
  },
  {
    label: "Activity",
    to: `${basePath}/activity`,
    icon: "i-lucide-activity",
    active: isActive("/activity"),
  },
]);

const rightNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Publish",
    to: `${basePath}/publish`,
    icon: "i-lucide-rocket",
    active: isActive("/publish"),
  },
  {
    label: "Settings",
    to: `${basePath}/settings`,
    icon: "i-lucide-settings",
    active: isActive("/settings"),
  },
]);
</script>

<template>
  <div
    class="flex [scrollbar-width:none] items-center justify-between gap-4 overflow-x-auto [&::-webkit-scrollbar]:hidden"
  >
    <UNavigationMenu
      :items="leftNavItems"
      aria-label="Collection"
      highlight
      color="neutral"
      class="z-0"
    />

    <UNavigationMenu
      :items="rightNavItems"
      aria-label="Collection management"
      highlight
      color="neutral"
    />
  </div>
</template>
