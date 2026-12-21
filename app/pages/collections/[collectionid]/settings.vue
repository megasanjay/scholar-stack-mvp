<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "settings",
});

const route = useRoute();

const { collectionid } = route.params as { collectionid: string };

const { data: collection } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  { key: `collection-${collectionid}` },
);

useSeoMeta({
  title: () =>
    collection.value?.title
      ? `Settings · ${collection.value.title}`
      : "Collection settings",
});

const basePath = `/collections/${collectionid}/settings`;

const navItems: NavigationMenuItem[] = [
  {
    label: "General",
    icon: "i-lucide-settings",
    to: basePath,
    exact: true,
  },
  {
    label: "Access",
    icon: "i-lucide-key-round",
    to: `${basePath}/access`,
  },
];
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Settings"
        description="Manage details, access and lifecycle for this collection."
        :ui="{ root: 'border-b-0' }"
      />

      <UPageBody>
        <div class="flex flex-col gap-8 md:flex-row md:items-start">
          <aside class="shrink-0 md:sticky md:top-32 md:w-56">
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
