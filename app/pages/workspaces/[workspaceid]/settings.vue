<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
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
    label: "Team",
    icon: "i-lucide-users",
    to: `${basePath}/team`,
  },
  {
    label: "Hidden collections",
    icon: "i-lucide-eye-off",
    to: `${basePath}/hidden-collections`,
    badge: workspace.value?.hiddenCollectionsCount || undefined,
  },
]);
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader :ui="{ root: 'border-b-0' }">
        <template #headline>
          <NuxtLink
            :to="`/workspaces/${workspaceid}`"
            class="flex items-center gap-1 text-sm font-normal text-(--ui-text-muted) transition-colors hover:text-(--ui-text)"
          >
            <UIcon name="i-lucide-arrow-left" class="size-4" />
            Back to {{ workspace?.title || "workspace" }}
          </NuxtLink>
        </template>

        <template #title>
          <div class="flex items-center gap-4">
            <UAvatar
              size="2xl"
              class="rounded-squircle bg-transparent"
              :src="entityAvatarUrl(workspace?.id)"
            />

            <div class="flex flex-col gap-0.5">
              <span>Workspace settings</span>

              <span class="text-sm font-normal text-(--ui-text-muted)">
                Manage details, members and collections for
                <span class="font-medium text-(--ui-text)">
                  {{ workspace?.title }}
                </span>
              </span>
            </div>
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
