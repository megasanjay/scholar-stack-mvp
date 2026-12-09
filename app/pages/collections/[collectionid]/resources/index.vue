<script setup lang="ts">
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
});

const toast = useToast();
const route = useRoute();

const { collectionid } = route.params as {
  collectionid: string;
};

const { data: collection, error } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  {},
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your collection",
    icon: "material-symbols:error",
  });

  await navigateTo("/dashboard");
}

useSeoMeta({
  title: () =>
    collection.value?.title
      ? `Resources · ${collection.value.title}`
      : "Resources",
});

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const canEdit = computed(
  () =>
    !collectionPermissionGetLoading.value &&
    collectionPermissionAbility.value.includes("edit"),
);

const isPublished = computed(() => !!collection.value?.version?.published);

const canAddResource = computed(
  () => canEdit.value && !!collection.value?.version && !isPublished.value,
);

const basePath = `/collections/${collectionid}`;

const UNKNOWN_TYPE = {
  icon: "mdi:file-question",
  label: "Unknown",
  value: "unknown",
};

const selectResourceType = (type: string) =>
  RESOURCE_TYPE_JSON.find((resourceType) => resourceType.value === type) ??
  UNKNOWN_TYPE;

/* -------------------------------------------------------------------------- */
/*                               Toolbar state                                */
/* -------------------------------------------------------------------------- */

const searchQuery = ref("");
const selectedType = ref("all");
const selectedSort = ref<"activity" | "name">("activity");
const selectedView = ref<"list" | "grouped">("list");

const sortOptions = [
  { label: "Recently updated", value: "activity", icon: "i-lucide-clock" },
  { label: "Name (A–Z)", value: "name", icon: "i-lucide-arrow-down-a-z" },
];

const resources = computed(() => collection.value?.resources ?? []);

const activeResources = computed(() =>
  resources.value.filter((resource) => resource.action !== "delete"),
);

const summary = computed(() => ({
  created: resources.value.filter((r) => r.action === "create").length,
  deleted: resources.value.filter((r) => r.action === "delete").length,
  incomplete: resources.value.filter((r) => r.filledIn === false).length,
  updated: resources.value.filter((r) => r.action === "update").length,
}));

// Only offer types that actually exist in this collection
const typeOptions = computed(() => {
  const counts = new Map<string, number>();

  for (const resource of resources.value) {
    counts.set(
      resource.resourceType,
      (counts.get(resource.resourceType) ?? 0) + 1,
    );
  }

  const options = [...counts.entries()]
    .map(([value, count]) => {
      const type = selectResourceType(value);

      return {
        icon: type.icon,
        label: `${type.label} (${count})`,
        sortKey: type.label.toLowerCase(),
        value,
      };
    })
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  return [
    { icon: "i-lucide-layers", label: "All types", value: "all" },
    ...options,
  ];
});

const compareByName = (a: ResourceType, b: ResourceType) =>
  (a.title || "").localeCompare(b.title || "", undefined, {
    sensitivity: "base",
  });

const compareByActivity = (a: ResourceType, b: ResourceType) =>
  new Date(b.updated).getTime() - new Date(a.updated).getTime();

const filteredResources = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();

  const filtered = resources.value.filter((resource) => {
    if (
      selectedType.value !== "all" &&
      resource.resourceType !== selectedType.value
    ) {
      return false;
    }

    if (!query) {
      return true;
    }

    return [
      resource.title,
      resource.description,
      resource.identifier,
      resource.versionLabel,
      selectResourceType(resource.resourceType).label,
    ].some((field) => field?.toLowerCase().includes(query));
  });

  return [...filtered].sort(
    selectedSort.value === "name" ? compareByName : compareByActivity,
  );
});

const groupedResources = computed(() => {
  const groups = new Map<string, ResourceType[]>();

  for (const resource of filteredResources.value) {
    const group = groups.get(resource.resourceType) ?? [];

    group.push(resource);
    groups.set(resource.resourceType, group);
  }

  return [...groups.entries()]
    .map(([value, items]) => ({ items, type: selectResourceType(value) }))
    .sort((a, b) => a.type.label.localeCompare(b.type.label));
});

const hasFilters = computed(
  () => searchQuery.value.trim() !== "" || selectedType.value !== "all",
);

const clearFilters = () => {
  searchQuery.value = "";
  selectedType.value = "all";
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Resources"
        description="Papers, datasets, software and other outputs that make up this collection."
      >
        <template #links>
          <UTooltip
            :disabled="canAddResource"
            :text="
              isPublished
                ? 'This version is published. Create a new draft to add resources.'
                : 'You need edit access to add resources.'
            "
          >
            <UButton
              color="primary"
              icon="i-lucide-plus"
              :disabled="!canAddResource"
              :to="`${basePath}/resources/new`"
            >
              <span class="w-max">Add resource</span>
            </UButton>
          </UTooltip>
        </template>
      </UPageHeader>

      <UPageBody>
        <div class="flex flex-col gap-6">
          <UAlert
            v-if="isPublished"
            color="info"
            variant="subtle"
            icon="i-lucide-lock"
            title="You're viewing a published version"
            description="Resources in a published version can't be changed. Start a new draft version to add or edit resources."
          />

          <!-- Stats -->
          <div
            v-if="resources.length"
            class="grid grid-cols-2 gap-4 sm:grid-cols-4"
          >
            <div
              class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
            >
              <span class="text-xs text-(--ui-text-muted)">Resources</span>

              <span class="text-2xl font-semibold">
                {{ activeResources.length }}
              </span>
            </div>

            <div
              class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
            >
              <span class="text-xs text-(--ui-text-muted)">
                Changes in this draft
              </span>

              <span class="text-2xl font-semibold">
                {{ summary.created + summary.updated + summary.deleted }}
              </span>

              <span class="text-xs text-(--ui-text-dimmed)">
                {{ summary.created }} new · {{ summary.updated }} updated ·
                {{ summary.deleted }} removed
              </span>
            </div>

            <div
              class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
            >
              <span class="text-xs text-(--ui-text-muted)">Resource types</span>

              <span class="text-2xl font-semibold">
                {{ typeOptions.length - 1 }}
              </span>
            </div>

            <div
              class="flex flex-col gap-1 rounded-xl border p-4"
              :class="
                summary.incomplete
                  ? 'border-(--ui-warning)/40 bg-(--ui-warning)/5'
                  : 'border-(--ui-border)'
              "
            >
              <span class="text-xs text-(--ui-text-muted)">Need details</span>

              <span
                class="text-2xl font-semibold"
                :class="{ 'text-(--ui-warning)': summary.incomplete }"
              >
                {{ summary.incomplete }}
              </span>
            </div>
          </div>

          <!-- Resource list -->
          <UCard
            v-if="resources.length"
            :ui="{ body: 'p-0 sm:p-0', header: 'p-3 sm:px-4' }"
          >
            <template #header>
              <div class="flex flex-wrap items-center gap-2">
                <UInput
                  v-model="searchQuery"
                  placeholder="Search by title, identifier or type..."
                  icon="i-lucide-search"
                  type="search"
                  class="min-w-56 flex-1"
                />

                <USelect
                  v-model="selectedType"
                  :items="typeOptions"
                  class="w-48"
                />

                <USelect
                  v-model="selectedSort"
                  :items="sortOptions"
                  class="w-48"
                />

                <UFieldGroup>
                  <UTooltip text="List view">
                    <UButton
                      color="neutral"
                      :variant="selectedView === 'list' ? 'subtle' : 'outline'"
                      icon="i-lucide-list"
                      aria-label="List view"
                      @click="selectedView = 'list'"
                    />
                  </UTooltip>

                  <UTooltip text="Group by type">
                    <UButton
                      color="neutral"
                      :variant="
                        selectedView === 'grouped' ? 'subtle' : 'outline'
                      "
                      icon="i-lucide-layout-list"
                      aria-label="Group by type"
                      @click="selectedView = 'grouped'"
                    />
                  </UTooltip>
                </UFieldGroup>
              </div>
            </template>

            <!-- No search results -->
            <div
              v-if="!filteredResources.length"
              class="flex flex-col items-center gap-3 px-4 py-12 text-center"
            >
              <UIcon
                name="i-lucide-search-x"
                class="size-8 text-(--ui-text-dimmed)"
              />

              <p class="font-medium">No matching resources</p>

              <p class="max-w-sm text-sm text-(--ui-text-muted)">
                Try a different search term or resource type.
              </p>

              <UButton
                color="neutral"
                variant="outline"
                size="sm"
                icon="i-lucide-x"
                @click="clearFilters"
              >
                Clear filters
              </UButton>
            </div>

            <!-- Flat list -->
            <ul
              v-else-if="selectedView === 'list'"
              class="divide-y divide-(--ui-border)"
            >
              <li v-for="resource in filteredResources" :key="resource.id">
                <ResourceCard
                  :resource="resource"
                  :collectionid="collectionid"
                  :can-edit="canAddResource"
                />
              </li>
            </ul>

            <!-- Grouped by type -->
            <div v-else class="divide-y divide-(--ui-border)">
              <section
                v-for="group in groupedResources"
                :key="group.type.value"
              >
                <div
                  class="flex items-center gap-2 bg-(--ui-bg-elevated)/50 px-4 py-2 sm:px-6"
                >
                  <UIcon
                    :name="group.type.icon"
                    class="size-4 text-(--ui-text-muted)"
                  />

                  <h3 class="text-sm font-semibold">{{ group.type.label }}</h3>

                  <UBadge color="neutral" variant="subtle" size="sm">
                    {{ group.items.length }}
                  </UBadge>
                </div>

                <ul class="divide-y divide-(--ui-border)">
                  <li v-for="resource in group.items" :key="resource.id">
                    <ResourceCard
                      :resource="resource"
                      :collectionid="collectionid"
                      :can-edit="canAddResource"
                      :show-type="false"
                    />
                  </li>
                </ul>
              </section>
            </div>

            <template v-if="hasFilters && filteredResources.length" #footer>
              <div
                class="flex items-center justify-between text-xs text-(--ui-text-muted)"
              >
                <span>
                  Showing {{ filteredResources.length }} of
                  {{ resources.length }} resources
                </span>

                <UButton
                  color="neutral"
                  variant="link"
                  size="xs"
                  @click="clearFilters"
                >
                  Clear filters
                </UButton>
              </div>
            </template>
          </UCard>

          <!-- Empty state -->
          <div
            v-else
            class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-(--ui-border-accented) px-4 py-16 text-center"
          >
            <div
              class="flex size-12 items-center justify-center rounded-full bg-(--ui-primary)/10"
            >
              <UIcon
                name="i-lucide-layers"
                class="size-6 text-(--ui-primary)"
              />
            </div>

            <p class="font-medium">No resources yet</p>

            <p class="max-w-sm text-sm text-(--ui-text-muted)">
              Add papers, datasets, software and other outputs to build out this
              collection.
            </p>

            <UButton
              v-if="canAddResource"
              color="primary"
              variant="soft"
              icon="i-lucide-plus"
              class="mt-1"
              :to="`${basePath}/resources/new`"
            >
              Add a resource
            </UButton>
          </div>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
