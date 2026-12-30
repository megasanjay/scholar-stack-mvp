<script setup lang="ts">
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "resources",
});

const toast = useToast();
const route = useRoute();

const { collectionid } = route.params as {
  collectionid: string;
};

const {
  data: collection,
  error,
  refresh,
} = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  {},
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your collection",
    icon: "i-lucide-circle-alert",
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
const showIncompleteOnly = ref(false);
// Set by the link in a review request's notification
const showAgentOnly = ref(route.query.changes === "agents");

const sortOptions = [
  { label: "Recently updated", value: "activity", icon: "i-lucide-clock" },
  { label: "Name (A–Z)", value: "name", icon: "i-lucide-arrow-down-a-z" },
];

const resources = computed(() => collection.value?.resources ?? []);

const isAgentChange = ({ action, agentName }: ResourceType) =>
  !!agentName && !!action && action !== "clone";

const agentChangeCount = computed(
  () => resources.value.filter(isAgentChange).length,
);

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

      return { count, icon: type.icon, label: type.label, value };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

  return [
    {
      count: resources.value.length,
      icon: "i-lucide-layers",
      label: "All",
      value: "all",
    },
    ...options,
  ];
});

const stats = computed(() => {
  const changes =
    summary.value.created + summary.value.updated + summary.value.deleted;

  return [
    {
      color: "primary",
      icon: "i-lucide-layers",
      label: "Resources",
      value: activeResources.value.length,
    },
    ...(isPublished.value
      ? []
      : [
          {
            color: "info",
            detail: `${summary.value.created} new · ${summary.value.updated} updated · ${summary.value.deleted} removed`,
            icon: "i-lucide-git-compare",
            label: "Changes in this draft",
            value: changes,
          },
        ]),
    {
      color: "neutral",
      icon: "i-lucide-shapes",
      label: "Resource types",
      value: typeOptions.value.length - 1,
    },
  ];
});

const toggleIncompleteOnly = () => {
  showIncompleteOnly.value = !showIncompleteOnly.value;
};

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

    if (showIncompleteOnly.value && resource.filledIn !== false) {
      return false;
    }

    if (showAgentOnly.value && !isAgentChange(resource)) {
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
  () =>
    searchQuery.value.trim() !== "" ||
    selectedType.value !== "all" ||
    showIncompleteOnly.value ||
    showAgentOnly.value,
);

const clearFilters = () => {
  searchQuery.value = "";
  selectedType.value = "all";
  showIncompleteOnly.value = false;
  showAgentOnly.value = false;
};

const STAT_ICON_CLASSES: Record<string, string> = {
  info: "bg-(--ui-info)/10 text-(--ui-info)",
  neutral: "bg-(--ui-bg-accented) text-(--ui-text-muted)",
  primary: "bg-(--ui-primary)/10 text-(--ui-primary)",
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
          <UButton
            v-if="canAddResource"
            color="neutral"
            variant="outline"
            icon="i-lucide-list-plus"
            :to="`${basePath}/resources/links`"
          >
            Add several links
          </UButton>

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

          <ProvenanceDraft
            v-if="!isPublished"
            :collectionid="collectionid"
            :revision="collection"
          />

          <!-- Stats -->
          <div
            v-if="resources.length"
            class="grid grid-cols-2 gap-3 sm:gap-4"
            :class="isPublished ? 'lg:grid-cols-3' : 'lg:grid-cols-4'"
          >
            <div
              v-for="stat in stats"
              :key="stat.label"
              class="flex items-start gap-3 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-4"
            >
              <div
                class="flex size-9 shrink-0 items-center justify-center rounded-lg"
                :class="STAT_ICON_CLASSES[stat.color]"
              >
                <UIcon :name="stat.icon" class="size-4.5" />
              </div>

              <div class="flex min-w-0 flex-col">
                <span class="text-xs font-medium text-(--ui-text-muted)">
                  {{ stat.label }}
                </span>

                <span class="text-2xl leading-tight font-semibold tabular-nums">
                  {{ stat.value }}
                </span>

                <span
                  v-if="stat.detail"
                  class="truncate text-xs text-(--ui-text-dimmed)"
                >
                  {{ stat.detail }}
                </span>
              </div>
            </div>

            <!-- Doubles as a quick filter when something needs attention -->
            <component
              :is="summary.incomplete ? 'button' : 'div'"
              :type="summary.incomplete ? 'button' : undefined"
              :aria-pressed="
                summary.incomplete ? showIncompleteOnly : undefined
              "
              class="flex items-start gap-3 rounded-xl border p-4 text-left transition"
              :class="[
                summary.incomplete
                  ? 'cursor-pointer border-(--ui-warning)/40 bg-(--ui-warning)/5 hover:bg-(--ui-warning)/10 focus-visible:ring-2 focus-visible:ring-(--ui-warning) focus-visible:outline-none'
                  : 'border-(--ui-border) bg-(--ui-bg)',
                { 'ring-2 ring-(--ui-warning)': showIncompleteOnly },
              ]"
              @click="summary.incomplete && toggleIncompleteOnly()"
            >
              <div
                class="flex size-9 shrink-0 items-center justify-center rounded-lg"
                :class="
                  summary.incomplete
                    ? 'bg-(--ui-warning)/15 text-(--ui-warning)'
                    : 'bg-(--ui-success)/10 text-(--ui-success)'
                "
              >
                <UIcon
                  :name="
                    summary.incomplete
                      ? 'i-lucide-triangle-alert'
                      : 'i-lucide-circle-check'
                  "
                  class="size-4.5"
                />
              </div>

              <div class="flex min-w-0 flex-col">
                <span class="text-xs font-medium text-(--ui-text-muted)">
                  Need details
                </span>

                <span
                  class="text-2xl leading-tight font-semibold tabular-nums"
                  :class="{ 'text-(--ui-warning)': summary.incomplete }"
                >
                  {{ summary.incomplete }}
                </span>

                <span class="truncate text-xs text-(--ui-text-dimmed)">
                  {{
                    !summary.incomplete
                      ? "All resources complete"
                      : showIncompleteOnly
                        ? "Showing only these · click to clear"
                        : "Click to review"
                  }}
                </span>
              </div>
            </component>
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
                  aria-label="Search resources"
                  icon="i-lucide-search"
                  type="search"
                  class="min-w-56 flex-1"
                />

                <USelect
                  v-model="selectedSort"
                  aria-label="Sort resources"
                  :items="sortOptions"
                  :icon="
                    sortOptions.find((o) => o.value === selectedSort)?.icon
                  "
                  class="w-52"
                />

                <UButton
                  v-if="agentChangeCount || showAgentOnly"
                  color="neutral"
                  :variant="showAgentOnly ? 'subtle' : 'outline'"
                  icon="i-lucide-bot"
                  :aria-pressed="showAgentOnly"
                  @click="showAgentOnly = !showAgentOnly"
                >
                  Agent changes

                  <span class="tabular-nums opacity-60">
                    {{ agentChangeCount }}
                  </span>
                </UButton>

                <UFieldGroup>
                  <UTooltip text="List view">
                    <UButton
                      color="neutral"
                      :variant="selectedView === 'list' ? 'subtle' : 'outline'"
                      icon="i-lucide-list"
                      aria-label="List view"
                      :aria-pressed="selectedView === 'list'"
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
                      :aria-pressed="selectedView === 'grouped'"
                      @click="selectedView = 'grouped'"
                    />
                  </UTooltip>
                </UFieldGroup>
              </div>

              <!-- Type filter chips -->
              <div
                v-if="typeOptions.length > 2"
                class="mt-3 flex flex-wrap items-center gap-1.5"
              >
                <UButton
                  v-for="option in typeOptions"
                  :key="option.value"
                  size="xs"
                  :color="selectedType === option.value ? 'primary' : 'neutral'"
                  :variant="selectedType === option.value ? 'soft' : 'outline'"
                  :icon="option.icon"
                  :aria-pressed="selectedType === option.value"
                  class="rounded-full"
                  @click="selectedType = option.value"
                >
                  {{ option.label }}

                  <span class="tabular-nums opacity-60">
                    {{ option.count }}
                  </span>
                </UButton>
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
                Try a different search term, resource type or filter.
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
                  @restored="refresh()"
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
                  class="sticky top-0 z-20 flex items-center gap-2 border-b border-(--ui-border) bg-(--ui-bg-elevated) px-4 py-2 sm:px-6"
                >
                  <UIcon
                    :name="group.type.icon"
                    class="size-4"
                    :class="outputFamily(group.type.value).color.text"
                  />

                  <h3 class="text-sm font-semibold">{{ group.type.label }}</h3>

                  <UBadge
                    color="neutral"
                    variant="subtle"
                    size="sm"
                    class="tabular-nums"
                  >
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
                      @restored="refresh()"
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
            class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-(--ui-border-accented) bg-(--ui-bg-elevated)/30 px-4 py-20 text-center"
          >
            <PictureTiles />

            <p class="text-lg font-semibold">No resources yet</p>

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

            <UButton
              v-if="canAddResource"
              color="neutral"
              variant="link"
              :to="`${basePath}/resources/links`"
            >
              Or paste a list of links
            </UButton>
          </div>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
