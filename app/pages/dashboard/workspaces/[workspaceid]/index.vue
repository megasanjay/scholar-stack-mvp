<script setup lang="ts">
import { useCollectionStore } from "@/stores/collection";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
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
    icon: "material-symbols:error",
  });

  await navigateTo("/dashboard");
}

useSeoMeta({
  title: () => workspace.value?.title ?? "Collections",
});

type CollectionItem = APIResponseWorkspaceCollectionItem;
type StatusFilter = "all" | "published" | "draft";
type SortKey = "updated" | "created" | "title";

const filterText = ref("");
const statusFilter = ref<StatusFilter>("all");
const sortKey = ref<SortKey>("updated");

const statusTabs = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
];

const sortOptions = [
  { label: "Recently updated", value: "updated", icon: "i-lucide-clock" },
  { label: "Recently created", value: "created", icon: "i-lucide-sparkles" },
  { label: "Title (A–Z)", value: "title", icon: "i-lucide-arrow-down-a-z" },
];

const collections = computed(() => workspace.value?.collections ?? []);

const isPublished = (collection: CollectionItem) =>
  !!collection.publishedVersionName;

const collectionStatus = (collection: CollectionItem) => {
  if (collection.version?.published) {
    return {
      label: collection.version.name
        ? `Published · ${collection.version.name}`
        : "Published",
      color: "success" as const,
      icon: "i-lucide-circle-check",
    };
  }

  if (collection.publishedVersionName) {
    return {
      label: "Unpublished changes",
      color: "warning" as const,
      icon: "i-lucide-pencil-line",
    };
  }

  return {
    label: "Draft",
    color: "neutral" as const,
    icon: "i-lucide-file-pen-line",
  };
};

const publishedCount = computed(
  () => collections.value.filter(isPublished).length,
);

const draftCount = computed(
  () => collections.value.length - publishedCount.value,
);

const visibleCollections = computed(() => {
  const query = filterText.value.trim().toLowerCase();

  const filtered = collections.value.filter((collection) => {
    if (statusFilter.value === "published" && !isPublished(collection)) {
      return false;
    }

    if (statusFilter.value === "draft" && isPublished(collection)) {
      return false;
    }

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

const hasActiveFilters = computed(
  () => filterText.value.trim() !== "" || statusFilter.value !== "all",
);

const clearFilters = () => {
  filterText.value = "";
  statusFilter.value = "all";
};

const pluralize = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader :ui="{ root: 'border-b-0' }">
        <template #title>
          <div class="flex items-center gap-4">
            <UAvatar
              size="3xl"
              class="rounded-squircle bg-transparent"
              :src="entityAvatarUrl(workspace?.id)"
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
          <!-- Toolbar -->
          <div
            v-if="collections.length"
            class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
          >
            <UTabs
              v-model="statusFilter"
              :items="
                statusTabs.map((tab) => ({
                  ...tab,
                  badge:
                    tab.value === 'all'
                      ? collections.length
                      : tab.value === 'published'
                        ? publishedCount
                        : draftCount,
                }))
              "
              :content="false"
              size="sm"
              variant="pill"
              color="neutral"
              class="w-full md:w-auto"
            />

            <div class="flex items-center gap-2">
              <UInput
                v-model="filterText"
                placeholder="Search collections..."
                icon="iconamoon:search-duotone"
                type="search"
                class="w-full md:w-72"
              />

              <USelect
                v-model="sortKey"
                :items="sortOptions"
                :icon="
                  sortOptions.find((option) => option.value === sortKey)?.icon
                "
                aria-label="Sort collections"
                class="w-48 shrink-0"
              />
            </div>
          </div>

          <!-- Collections -->
          <div
            v-if="visibleCollections.length"
            class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            <NuxtLink
              v-for="collection in visibleCollections"
              :key="collection.id"
              :to="`/dashboard/collections/${collection.id}`"
              class="group flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-5 transition-all hover:-translate-y-0.5 hover:border-(--ui-primary)/50 hover:shadow-lg"
            >
              <div class="flex items-start justify-between gap-3">
                <UAvatar
                  size="xl"
                  class="rounded-squircle bg-transparent"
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
              <template v-if="filterText.trim()">
                No collections match "{{ filterText.trim() }}"
              </template>

              <template v-else>
                No
                {{ statusFilter === "published" ? "published" : "draft" }}
                collections
              </template>
            </p>

            <UButton variant="link" size="sm" @click="clearFilters">
              Clear filters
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

          <!-- Hidden collections -->
          <NuxtLink
            v-if="workspace?.hiddenCollectionsCount"
            :to="`/dashboard/workspaces/${workspaceid}/settings/hidden-collections`"
            class="flex items-center justify-center gap-1.5 text-xs text-(--ui-text-dimmed) transition-colors hover:text-(--ui-text-muted)"
          >
            <UIcon name="i-lucide-eye-off" class="size-3.5" />
            {{
              pluralize(workspace.hiddenCollectionsCount, "hidden collection")
            }}
            in this workspace
          </NuxtLink>
        </div>

        <ModalNewCollection />
      </UPageBody>
    </UPage>
  </UContainer>
</template>
