<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();

const { collectionid } = route.params as { collectionid: string };

const { data: collection, error } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  {
    lazy: true,
    server: false,
  },
);

if (error.value) {
  console.error(error.value);
}

const isDraftVersion = computed(
  () => !!collection.value?.version && !collection.value.version.published,
);

const basePath = `/collections/${collectionid}`;

const isActive = (path: string) => route.path.startsWith(`${basePath}${path}`);

const leftNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Overview",
    to: basePath,
    icon: "i-lucide-layout-dashboard",
    active: route.path === basePath,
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
]);

const rightNavItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Publish",
    to: `${basePath}/publish`,
    icon: "i-lucide-rocket",
    active: isActive("/publish"),
    badge: isDraftVersion.value
      ? { label: "Draft", color: "warning", variant: "subtle", size: "sm" }
      : undefined,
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
      highlight
      color="neutral"
      class="z-0"
    />

    <UNavigationMenu :items="rightNavItems" highlight color="neutral" />
  </div>
</template>
