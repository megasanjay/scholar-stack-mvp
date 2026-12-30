<script setup lang="ts">
import type { LocationQueryRaw } from "vue-router";
import { useDebounceFn } from "@vueuse/core";
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";
import LICENSE_JSON from "@/assets/json/license.json";

definePageMeta({ layout: "public" });

useSeoMeta({
  title: "Catalog",
  description:
    "Search and browse published collections, from research studies to books and stories.",
});

const toast = useToast();
const route = useRoute();
const { $dayjs } = useNuxtApp();

/* -------------------------------------------------------------------------- */
/*                              URL query state                               */
/* -------------------------------------------------------------------------- */

type ListFilter = "keyword" | "license" | "org" | "type";

const LIST_FILTERS: ListFilter[] = ["type", "org", "license", "keyword"];

const sortOptions = [
  { label: "Recently published", value: "recent" },
  { label: "Oldest first", value: "oldest" },
  { label: "Title (A–Z)", value: "title" },
  { label: "Most starred", value: "stars" },
];

const toList = (value: unknown) =>
  [value]
    .flat()
    .filter((item): item is string => typeof item === "string" && !!item);

const parsePage = (value: unknown) => {
  const parsed = Number.parseInt(String(value ?? "1"), 10);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
};

// The URL is the source of truth, so every view can be linked and shared
const state = computed(() => ({
  // Links can carry the same keyword in two spellings; keep the first
  keyword: toList(route.query.keyword).filter(
    (item, index, list) =>
      list.findIndex((other) => isSameKeyword(other, item)) === index,
  ),
  license: toList(route.query.license),
  org: toList(route.query.org),
  page: parsePage(route.query.page),
  q: typeof route.query.q === "string" ? route.query.q : "",
  sort: sortOptions.some((option) => option.value === route.query.sort)
    ? (route.query.sort as string)
    : "recent",
  type: toList(route.query.type),
}));

const updateQuery = (
  patch: Partial<Record<string, number | string | string[] | undefined>>,
  { keepPage = false, replace = false } = {},
) => {
  const merged: LocationQueryRaw = { ...route.query, ...patch };

  // Any change to what is shown starts again from the first page
  if (!keepPage) merged.page = undefined;

  // Drop empty values and defaults so URLs stay short
  const next = Object.fromEntries(
    Object.entries(merged).filter(([key, value]) => {
      const empty =
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && !value.length);

      return !(
        empty ||
        (key === "sort" && value === "recent") ||
        (key === "page" && value === 1)
      );
    }),
  );

  return navigateTo({ path: "/view", query: next }, { replace });
};

/* -------------------------------------------------------------------------- */
/*                                   Search                                   */
/* -------------------------------------------------------------------------- */

const searchInput = ref(state.value.q);

// Keep the box in step with back/forward navigation
watch(
  () => state.value.q,
  (value) => {
    if (value !== searchInput.value.trim()) searchInput.value = value;
  },
);

const commitSearch = () => {
  const q = searchInput.value.trim();

  if (q !== state.value.q) updateQuery({ q }, { replace: true });
};

const commitSearchSoon = useDebounceFn(commitSearch, 350);

watch(searchInput, () => commitSearchSoon());

// A search still waiting would bring the reader back from the page they opened
onBeforeRouteLeave(() => commitSearchSoon.cancel());

/* -------------------------------------------------------------------------- */
/*                                    Data                                    */
/* -------------------------------------------------------------------------- */

const { data, error, status } = await useFetch("/api/discover/collections", {
  key: "catalog",
  query: computed(() => ({
    keyword: state.value.keyword,
    license: state.value.license,
    org: state.value.org,
    page: state.value.page,
    q: state.value.q || undefined,
    sort: state.value.sort,
    type: state.value.type,
  })),
});

watch(
  error,
  (value) => {
    if (!value) return;

    console.log(value);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load the catalog",
      icon: "i-lucide-circle-alert",
    });
  },
  { immediate: true },
);

const collections = computed(() => data.value?.collections ?? []);

const facets = computed(
  () =>
    data.value?.facets ?? { keywords: [], licenses: [], orgs: [], types: [] },
);

const isLoading = computed(() => status.value === "pending");

const resultRange = computed(() => {
  if (!data.value?.count) return "";

  const start = (data.value.page - 1) * data.value.pageSize + 1;
  const end = start + data.value.collections.length - 1;

  return `${start.toLocaleString()}–${end.toLocaleString()} of ${data.value.count.toLocaleString()}`;
});

/* -------------------------------------------------------------------------- */
/*                                  Filters                                   */
/* -------------------------------------------------------------------------- */

const filtersOpen = ref(false);

const toggleFilter = (filter: ListFilter, value: string) => {
  const current = state.value[filter];
  const isSame = (item: string) =>
    filter === "keyword" ? isSameKeyword(item, value) : item === value;

  updateQuery({
    [filter]: current.some(isSame)
      ? current.filter((item) => !isSame(item))
      : [...current, value],
  });
};

const activeFilterCount = computed(() =>
  LIST_FILTERS.reduce((total, filter) => total + state.value[filter].length, 0),
);

const hasActiveQuery = computed(
  () => activeFilterCount.value > 0 || !!state.value.q,
);

const clearAll = () => {
  searchInput.value = "";
  updateQuery({ keyword: [], license: [], org: [], q: "", type: [] });
};

const clearSearch = () => {
  searchInput.value = "";
  updateQuery({ q: "" });
};

const typeOption = (value: string) =>
  COLLECTION_TYPE_JSON.find((option) => option.value === value) ?? {
    icon: "bi:collection-fill",
    label: "Other",
  };

const licenseLabel = (value: string) =>
  LICENSE_JSON.find((option) => option.value === value)?.label ?? value;

const orgLabel = (slug: string) =>
  facets.value.orgs.find((org) => org.value === slug)?.label || `@${slug}`;

// Chips for everything currently narrowing the results
const activeChips = computed(() => [
  ...state.value.type.map((value) => ({
    filter: "type" as const,
    value,
    label: typeOption(value).label,
  })),
  ...state.value.org.map((value) => ({
    filter: "org" as const,
    value,
    label: orgLabel(value),
  })),
  ...state.value.license.map((value) => ({
    filter: "license" as const,
    value,
    label: licenseLabel(value),
  })),
  ...state.value.keyword.map((value) => ({
    filter: "keyword" as const,
    value,
    label: value,
  })),
]);

/* -------------------------------------------------------------------------- */
/*                                 Pagination                                 */
/* -------------------------------------------------------------------------- */

const requestNewPage = (newPage: number) => {
  updateQuery({ page: newPage }, { keepPage: true });

  if (import.meta.client)
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
};

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const creatorLine = (names: string[]) => {
  if (names.length <= 3) return names.join("; ");

  return `${names.slice(0, 3).join("; ")} +${names.length - 3} more`;
};
</script>

<template>
  <UContainer>
    <UPage>
      <template #left>
        <UPageAside>
          <div class="mb-4 flex h-6 items-center justify-between">
            <h2 class="text-sm font-semibold text-(--ui-text-highlighted)">
              Filters
            </h2>

            <UButton
              v-if="hasActiveQuery"
              size="xs"
              color="neutral"
              variant="link"
              label="Clear all"
              class="px-0"
              @click="clearAll"
            />
          </div>

          <CatalogFilters
            :facets="facets"
            :selected="state"
            @toggle="toggleFilter"
          />
        </UPageAside>
      </template>

      <UPageHeader
        title="Catalog"
        description="Search published collections and what is behind them. Each version is citable and kept as it was published."
        :ui="{ root: 'border-b-0 pb-6', description: 'mt-2 text-base' }"
      />

      <!-- The default body spacing is meant for page sections, not a list -->
      <UPageBody class="mt-0 space-y-4">
        <!-- Search and sort -->
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <UInput
            v-model="searchInput"
            icon="i-lucide-search"
            size="lg"
            placeholder="Search by title, description, keyword, creator or organization"
            aria-label="Search the catalog"
            class="flex-1"
            :ui="{ base: 'text-ellipsis' }"
            :loading="isLoading && !!searchInput"
            @keydown.enter="commitSearch"
          >
            <template v-if="searchInput" #trailing>
              <UButton
                color="neutral"
                variant="link"
                size="sm"
                icon="i-lucide-x"
                aria-label="Clear search"
                @click="searchInput = ''"
              />
            </template>
          </UInput>

          <div class="flex items-center gap-2">
            <UButton
              class="lg:hidden"
              color="neutral"
              variant="outline"
              size="lg"
              icon="i-lucide-sliders-horizontal"
              @click="filtersOpen = true"
            >
              Filters
              <UBadge v-if="activeFilterCount" size="sm" variant="subtle">
                {{ activeFilterCount }}
              </UBadge>
            </UButton>

            <USelect
              :model-value="state.sort"
              :items="sortOptions"
              size="lg"
              icon="i-lucide-arrow-down-up"
              aria-label="Sort by"
              class="min-w-48 flex-1 sm:flex-none"
              @update:model-value="(sort) => updateQuery({ sort })"
            />
          </div>
        </div>

        <!-- Result summary and active filters -->
        <div class="flex min-h-6 flex-wrap items-center gap-2 text-sm">
          <span class="mr-1 text-(--ui-text-muted) tabular-nums">
            <template v-if="data?.count">
              Showing {{ resultRange }}
              {{ data.count === 1 ? "collection" : "collections" }}
            </template>

            <template v-else-if="!isLoading">No results</template>
          </span>

          <UButton
            v-if="state.q"
            size="xs"
            color="primary"
            variant="subtle"
            trailing-icon="i-lucide-x"
            :aria-label="`Clear search “${state.q}”`"
            class="max-w-full"
            @click="clearSearch"
          >
            <span class="truncate">“{{ state.q }}”</span>
          </UButton>

          <UButton
            v-for="chip in activeChips"
            :key="`${chip.filter}:${chip.value}`"
            size="xs"
            color="primary"
            variant="subtle"
            trailing-icon="i-lucide-x"
            :aria-label="`Remove filter ${chip.label}`"
            @click="toggleFilter(chip.filter, chip.value)"
          >
            {{ chip.label }}
          </UButton>

          <UButton
            v-if="activeChips.length + (state.q ? 1 : 0) > 1"
            size="xs"
            color="neutral"
            variant="link"
            label="Clear all"
            @click="clearAll"
          />
        </div>

        <!-- Error -->
        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="We couldn't load the catalog"
          description="Please try again in a moment."
        />

        <!-- First load -->
        <div v-else-if="isLoading && !data" class="flex flex-col gap-4">
          <UCard v-for="n in 4" :key="n">
            <div class="flex gap-4">
              <USkeleton class="hidden size-12 rounded-[25%] sm:block" />

              <div class="flex flex-1 flex-col gap-2">
                <USkeleton class="h-5 w-2/3" />

                <USkeleton class="h-4 w-1/3" />

                <USkeleton class="h-4 w-full" />
              </div>
            </div>
          </UCard>
        </div>

        <!-- Empty -->
        <UCard v-else-if="!collections.length && !isLoading">
          <div class="flex flex-col items-center gap-3 py-10 text-center">
            <UIcon
              v-if="hasActiveQuery"
              name="i-lucide-search-x"
              class="size-8 text-(--ui-text-dimmed)"
            />

            <PictureTiles v-else />

            <div>
              <h2 class="font-semibold">
                {{
                  hasActiveQuery
                    ? "No collections match"
                    : "Nothing published yet"
                }}
              </h2>

              <p class="text-sm text-(--ui-text-muted)">
                {{
                  hasActiveQuery
                    ? "Try different words or remove some filters."
                    : "Published collections will show up here."
                }}
              </p>
            </div>

            <UButton
              v-if="hasActiveQuery"
              color="neutral"
              variant="outline"
              icon="i-lucide-filter-x"
              label="Clear search and filters"
              @click="clearAll"
            />
          </div>
        </UCard>

        <!-- Results -->
        <div
          v-else
          class="flex flex-col gap-4 transition-opacity"
          :class="{ 'opacity-60': isLoading }"
          :aria-busy="isLoading"
        >
          <UCard
            v-for="item in collections"
            :key="item.id"
            class="group relative transition-colors hover:bg-(--ui-bg-elevated)/50"
            :ui="{ body: 'p-4 sm:p-5' }"
          >
            <div class="flex gap-4">
              <UAvatar
                :src="entityAvatarUrl(item.id, item.imageUrl)"
                :alt="item.title"
                size="xl"
                class="hidden shrink-0 rounded-[25%] bg-transparent sm:flex"
              />

              <div class="flex min-w-0 flex-1 flex-col gap-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <NuxtLink
                      :to="`/view/c${item.id}`"
                      class="line-clamp-2 text-lg font-semibold text-(--ui-text-highlighted) group-hover:text-(--ui-primary)"
                    >
                      <!-- Make the whole card clickable -->
                      <span class="absolute inset-0" aria-hidden="true" />
                      {{ item.title || "Untitled collection" }}
                    </NuxtLink>

                    <p
                      v-if="item.creators.length"
                      class="mt-0.5 truncate text-sm text-(--ui-text-muted)"
                    >
                      {{ creatorLine(item.creators) }}
                    </p>
                  </div>

                  <UBadge
                    color="success"
                    variant="subtle"
                    size="sm"
                    icon="i-lucide-tag"
                    class="shrink-0 font-mono"
                  >
                    {{ item.versionName }}
                  </UBadge>
                </div>

                <p
                  v-if="item.description"
                  class="line-clamp-2 text-sm text-(--ui-text-toned)"
                >
                  {{ item.description }}
                </p>

                <!-- Keywords filter the catalog; they sit above the card link -->
                <ul
                  v-if="item.keywords.length"
                  class="relative z-10 flex flex-wrap items-center gap-1.5"
                >
                  <li
                    v-for="keyword in item.keywords.slice(0, 5)"
                    :key="keyword"
                  >
                    <UButton
                      size="xs"
                      :color="
                        includesKeyword(state.keyword, keyword)
                          ? 'primary'
                          : 'neutral'
                      "
                      variant="soft"
                      :aria-label="`Filter by keyword ${keyword}`"
                      @click="toggleFilter('keyword', keyword)"
                    >
                      {{ keyword }}
                    </UButton>
                  </li>

                  <li
                    v-if="item.keywords.length > 5"
                    class="text-xs text-(--ui-text-muted)"
                  >
                    +{{ item.keywords.length - 5 }} more
                  </li>
                </ul>

                <div
                  class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-(--ui-text-muted)"
                >
                  <span class="flex items-center gap-1.5">
                    <UIcon
                      :name="typeOption(item.type).icon"
                      class="size-3.5"
                      :class="collectionTypeColor(item.type).text"
                    />
                    {{ typeOption(item.type).label }}
                  </span>

                  <NuxtLink
                    v-if="item.org"
                    :to="`/org/${item.org.slug}`"
                    class="relative z-10 flex items-center gap-1.5 hover:text-(--ui-primary)"
                  >
                    <UIcon name="i-lucide-building-2" class="size-3.5" />
                    {{ item.org.title || `@${item.org.slug}` }}
                  </NuxtLink>

                  <UTooltip
                    v-if="item.publishedOn"
                    :text="
                      $dayjs(item.publishedOn).format('MMMM D, YYYY - h:mm A')
                    "
                  >
                    <span class="relative z-10 flex items-center gap-1.5">
                      <UIcon name="i-lucide-calendar" class="size-3.5" />
                      Published {{ $dayjs(item.publishedOn).fromNow() }}
                    </span>
                  </UTooltip>

                  <span v-if="item.license" class="flex items-center gap-1.5">
                    <UIcon name="i-lucide-scale" class="size-3.5" />
                    {{ licenseLabel(item.license) }}
                  </span>

                  <span class="ml-auto flex items-center gap-4">
                    <UTooltip text="Resources">
                      <span
                        class="relative z-10 flex items-center gap-1.5 tabular-nums"
                      >
                        <UIcon name="i-lucide-layers" class="size-3.5" />
                        {{ displayAbbreviatedNumber(item.resourceCount) }}
                        <span class="sr-only">resources</span>
                      </span>
                    </UTooltip>

                    <UTooltip text="Views">
                      <span
                        class="relative z-10 flex items-center gap-1.5 tabular-nums"
                      >
                        <UIcon name="i-lucide-eye" class="size-3.5" />
                        {{ displayAbbreviatedNumber(fakeViewCount(item.id)) }}
                        <span class="sr-only">views</span>
                      </span>
                    </UTooltip>

                    <UTooltip text="Stars">
                      <span
                        class="relative z-10 flex items-center gap-1.5 tabular-nums"
                      >
                        <UIcon name="i-lucide-star" class="size-3.5" />
                        {{ displayAbbreviatedNumber(item.stars) }}
                        <span class="sr-only">stars</span>
                      </span>
                    </UTooltip>
                  </span>
                </div>
              </div>
            </div>
          </UCard>
        </div>

        <div
          v-if="data && data.count > data.pageSize"
          class="flex justify-center pt-4"
        >
          <UPagination
            aria-label="Pages"
            :page="state.page"
            :total="data.count"
            :items-per-page="data.pageSize"
            @update:page="requestNewPage"
          />
        </div>
      </UPageBody>
    </UPage>

    <!-- Filters on small screens -->
    <USlideover
      v-model:open="filtersOpen"
      title="Filters"
      side="left"
      :ui="{ body: 'flex flex-col' }"
    >
      <template #body>
        <CatalogFilters
          :facets="facets"
          :selected="state"
          @toggle="toggleFilter"
        />
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-between gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="Clear all"
            :disabled="!hasActiveQuery"
            @click="clearAll"
          />

          <UButton
            :label="
              data ? `Show ${data.count.toLocaleString()} results` : 'Done'
            "
            @click="filtersOpen = false"
          />
        </div>
      </template>
    </USlideover>
  </UContainer>
</template>
