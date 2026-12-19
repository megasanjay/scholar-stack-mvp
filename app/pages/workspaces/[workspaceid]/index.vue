<script setup lang="ts">
import { useCollectionStore } from "@/stores/collection";
import { NuxtLink } from "#components";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "workspace",
});

const toast = useToast();
const route = useRoute();

const collectionStore = useCollectionStore();

const { workspaceid } = route.params as { workspaceid: string };

const { data: workspace, error } = await useFetch(
  `/api/workspaces/${workspaceid}`,
  {},
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your collections",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

useSeoMeta({
  title: () => workspace.value?.title ?? "Collections",
});

type CollectionItem = APIResponseWorkspaceCollectionItem;
type SortKey = "updated" | "created" | "title";

const filterText = ref("");
const sortKey = ref<SortKey>("updated");

const sortOptions = [
  { label: "Recently updated", value: "updated", icon: "i-lucide-clock" },
  { label: "Recently created", value: "created", icon: "i-lucide-sparkles" },
  { label: "Title (A–Z)", value: "title", icon: "i-lucide-arrow-down-a-z" },
];

const collections = computed(() => workspace.value?.collections ?? []);

// Publishing always opens a new draft, so the latest version is never the
// published one. A collection's status is whether any version was published.
const collectionStatus = (collection: CollectionItem) => {
  if (collection.publishedVersionName) {
    return {
      label: `Published · ${collection.publishedVersionName}`,
      color: "success" as const,
      icon: "i-lucide-circle-check",
    };
  }

  return {
    label: "Not published",
    color: "neutral" as const,
    icon: "i-lucide-circle-dashed",
  };
};

const stats = computed(() => [
  {
    icon: "i-lucide-library",
    label: "Collections",
    value: collections.value.length,
  },
  {
    icon: "i-lucide-users",
    label: "Members",
    to: `/workspaces/${workspaceid}/team`,
    value: workspace.value?.memberCount ?? 0,
  },
]);

const visibleCollections = computed(() => {
  const query = filterText.value.trim().toLowerCase();

  const filtered = collections.value.filter((collection) => {
    if (!query) return true;

    return (
      collection.title.toLowerCase().includes(query) ||
      collection.description.toLowerCase().includes(query)
    );
  });

  return [...filtered].sort((a, b) => {
    if (sortKey.value === "title") {
      return (a.title || "Untitled").localeCompare(b.title || "Untitled");
    }

    return (
      new Date(b[sortKey.value]).getTime() -
      new Date(a[sortKey.value]).getTime()
    );
  });
});

const hasActiveFilters = computed(() => filterText.value.trim() !== "");

const clearFilters = () => {
  filterText.value = "";
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader :ui="{ root: 'border-b-0' }">
        <template #title>
          <div class="flex items-center gap-4">
            <UAvatar
              size="3xl"
              class="rounded-[25%] bg-transparent"
              :src="entityAvatarUrl(workspace?.id, workspace?.imageUrl)"
            />

            <div class="flex flex-col gap-1">
              <div class="flex items-center gap-2">
                <span>{{ workspace?.title }}</span>

                <UBadge
                  v-if="workspace?.type === 'personal'"
                  color="warning"
                  variant="subtle"
                  size="sm"
                >
                  Personal
                </UBadge>
              </div>

              <span class="text-sm font-normal text-(--ui-text-muted)">
                {{
                  workspace?.description ||
                  (workspace?.type === "personal"
                    ? "Your private space for collections only you manage."
                    : "No description provided.")
                }}
              </span>
            </div>
          </div>
        </template>

        <template #links>
          <UButton
            color="primary"
            icon="mdi:plus"
            @click="collectionStore.showNewCollectionModal"
          >
            <span class="w-max"> New collection </span>
          </UButton>
        </template>
      </UPageHeader>

      <UPageBody>
        <div class="flex flex-col gap-6">
          <!-- Stats -->
          <div class="grid grid-cols-2 gap-4">
            <component
              :is="stat.to ? NuxtLink : 'div'"
              v-for="stat in stats"
              :key="stat.label"
              :to="stat.to"
              class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
              :class="{
                'transition-colors hover:border-(--ui-primary)/50': stat.to,
              }"
            >
              <span
                class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)"
              >
                <UIcon :name="stat.icon" class="size-3.5" />
                {{ stat.label }}
              </span>

              <span class="text-2xl font-semibold">{{ stat.value }}</span>
            </component>
          </div>

          <!-- Toolbar -->
          <div v-if="collections.length" class="flex items-center gap-2">
            <UInput
              v-model="filterText"
              placeholder="Search collections..."
              icon="iconamoon:search-duotone"
              type="search"
              class="w-full sm:w-72"
            />

            <USelect
              v-model="sortKey"
              :items="sortOptions"
              :icon="
                sortOptions.find((option) => option.value === sortKey)?.icon
              "
              aria-label="Sort collections"
              class="ml-auto w-52 shrink-0"
            />
          </div>

          <!-- Collections -->
          <div
            v-if="visibleCollections.length"
            class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            <NuxtLink
              v-for="collection in visibleCollections"
              :key="collection.id"
              :to="`/collections/${collection.id}`"
              class="group flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-5 transition-all hover:-translate-y-0.5 hover:border-(--ui-primary)/50 hover:shadow-lg"
            >
              <div class="flex items-start justify-between gap-3">
                <UAvatar
                  size="xl"
                  class="rounded-[25%] bg-transparent"
                  :src="
                    withCacheBuster(collection.imageUrl, collection.updated) ||
                    entityAvatarUrl(collection.id)
                  "
                />

                <UBadge
                  :color="collectionStatus(collection).color"
                  :icon="collectionStatus(collection).icon"
                  variant="subtle"
                  size="sm"
                >
                  {{ collectionStatus(collection).label }}
                </UBadge>
              </div>

              <div class="flex flex-1 flex-col gap-1">
                <span
                  class="font-semibold transition-colors group-hover:text-(--ui-primary)"
                  :class="{
                    'text-(--ui-text-muted) italic': !collection.title,
                  }"
                >
                  {{ collection.title || "Untitled collection" }}
                </span>

                <p class="line-clamp-3 text-sm text-(--ui-text-muted)">
                  {{ collection.description || "No description provided." }}
                </p>
              </div>

              <div
                class="flex items-center gap-4 border-t border-(--ui-border) pt-4 text-xs text-(--ui-text-muted)"
              >
                <span
                  class="flex items-center gap-1"
                  :title="
                    $dayjs(collection.updated).format('MMMM D, YYYY h:mm A')
                  "
                >
                  <UIcon name="i-lucide-clock" class="size-4" />
                  Updated {{ $dayjs(collection.updated).fromNow() }}
                </span>

                <UIcon
                  name="i-lucide-arrow-right"
                  class="ml-auto size-4 transition-transform group-hover:translate-x-1 group-hover:text-(--ui-primary)"
                />
              </div>
            </NuxtLink>
          </div>

          <!-- No results for the current filters -->
          <div
            v-else-if="collections.length && hasActiveFilters"
            class="flex flex-col items-center gap-2 rounded-xl border border-dashed border-(--ui-border-accented) px-4 py-10 text-center"
          >
            <UIcon
              name="i-lucide-search-x"
              class="size-8 text-(--ui-text-dimmed)"
            />

            <p class="font-medium">
              No collections match "{{ filterText.trim() }}"
            </p>

            <UButton variant="link" size="sm" @click="clearFilters">
              Clear search
            </UButton>
          </div>

          <!-- No collections at all -->
          <div
            v-else-if="!collections.length"
            class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-(--ui-border-accented) px-4 py-12 text-center"
          >
            <div
              class="flex size-12 items-center justify-center rounded-full bg-(--ui-primary)/10"
            >
              <UIcon
                name="i-lucide-library"
                class="size-6 text-(--ui-primary)"
              />
            </div>

            <p class="text-lg font-medium">No collections yet</p>

            <p class="max-w-sm text-sm text-(--ui-text-muted)">
              Collections group related resources like papers, datasets and code
              so you can version and publish them together.
            </p>

            <UButton
              color="primary"
              variant="soft"
              icon="mdi:plus"
              class="mt-2"
              @click="collectionStore.showNewCollectionModal"
            >
              Create a collection
            </UButton>
          </div>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
