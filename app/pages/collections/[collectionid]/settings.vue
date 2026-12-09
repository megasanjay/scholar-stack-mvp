<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
});

const route = useRoute();

const { collectionid } = route.params as { collectionid: string };

const { data: collection } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  {},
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
    label: "Team",
    icon: "i-lucide-users",
    to: `${basePath}/team`,
  },
];
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader :ui="{ root: 'border-b-0' }">
        <template #title>
          <div class="flex flex-col gap-0.5">
            <span>Collection settings</span>

            <span class="text-sm font-normal text-(--ui-text-muted)">
              Manage details and access for
              <span class="font-medium text-(--ui-text)">
                {{ collection?.title || "this collection" }}
              </span>
            </span>
          </div>
        </template>
      </UPageHeader>

      <UPageBody>
        <div class="flex flex-col gap-8 md:flex-row md:items-start">
          <aside class="shrink-0 md:sticky md:top-24 md:w-56">
            <UNavigationMenu
              :items="navItems"
              orientation="vertical"
              color="neutral"
              highlight
              class="hidden md:flex"
            />

            <UNavigationMenu
              :items="navItems"
              orientation="horizontal"
              color="neutral"
              highlight
              class="-mx-2 overflow-x-auto border-b border-(--ui-border) md:hidden"
            />
          </aside>

          <div class="min-w-0 flex-1">
            <NuxtPage />
          </div>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
