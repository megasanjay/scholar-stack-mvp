<script setup lang="ts">
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";

definePageMeta({ layout: "public" });

useSeoMeta({
  title: "Catalog",
  description: "Browse recently published collections.",
});

const toast = useToast();
const route = useRoute();
const { $dayjs } = useNuxtApp();

/* -------------------------------------------------------------------------- */
/*                                    Data                                    */
/* -------------------------------------------------------------------------- */

const parsePage = (value: unknown) => {
  const parsed = Number.parseInt(String(value ?? "1"), 10);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
};

const page = ref(parsePage(route.query.page));

// Keep the page in step with back/forward navigation
watch(
  () => route.query.page,
  (value) => {
    page.value = parsePage(value);
  },
);

const { data, error, status } = await useFetch("/api/discover/collections", {
  key: "discover-collections",
  query: computed(() => ({ page: page.value - 1 })),
});

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load the catalog",
    icon: "i-lucide-circle-alert",
  });
}

const collections = computed(() => data.value?.collections ?? []);

const requestNewPage = (newPage: number) => {
  navigateTo({ path: "/view", query: { page: newPage } });

  if (import.meta.client) window.scrollTo({ top: 0, behavior: "smooth" });
};

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const collectionType = (type: string) =>
  COLLECTION_TYPE_JSON.find((option) => option.value === type) ?? {
    icon: "bi:collection-fill",
    label: "Other",
  };

interface Creator {
  creatorName?: string;
}

const creatorNames = (creators: unknown) =>
  (Array.isArray(creators) ? (creators as Creator[]) : [])
    .map((creator) => creator.creatorName)
    .filter((name): name is string => !!name);

const creatorLine = (creators: unknown) => {
  const names = creatorNames(creators);

  if (names.length <= 3) return names.join("; ");

  return `${names.slice(0, 3).join("; ")} +${names.length - 3} more`;
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Catalog"
        description="Recently published collections of research resources. Each version is citable and kept as it was published."
      >
        <template #links>
          <UBadge
            v-if="data?.count"
            color="neutral"
            variant="subtle"
            size="lg"
            icon="i-lucide-library"
          >
            {{ displayAbbreviatedNumber(data.count) }}
            {{ data.count === 1 ? "collection" : "collections" }}
          </UBadge>
        </template>
      </UPageHeader>

      <UPageBody>
        <!-- Error -->
        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="We couldn't load the catalog"
          description="Please try again in a moment."
        />

        <!-- Empty -->
        <UCard v-else-if="!collections.length && status !== 'pending'">
          <div class="flex flex-col items-center gap-3 py-10 text-center">
            <UIcon
              name="i-lucide-library"
              class="size-8 text-(--ui-text-dimmed)"
            />

            <div>
              <h2 class="font-semibold">Nothing published yet</h2>

              <p class="text-sm text-(--ui-text-muted)">
                Published collections will show up here.
              </p>
            </div>
          </div>
        </UCard>

        <!-- Results -->
        <div
          v-else
          class="flex flex-col gap-4 transition-opacity"
          :class="{ 'opacity-60': status === 'pending' }"
        >
          <UCard
            v-for="item in collections"
            :key="item.id"
            class="group relative transition-colors hover:bg-(--ui-bg-elevated)/50"
          >
            <div class="flex gap-4">
              <UAvatar
                :src="item.collection.imageUrl"
                :alt="item.collectionTitle"
                size="xl"
                class="hidden shrink-0 rounded-[25%] bg-transparent sm:flex"
              />

              <div class="flex min-w-0 flex-1 flex-col gap-2">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <NuxtLink
                      :to="`/view/v${item.id}`"
                      class="line-clamp-2 text-lg font-semibold text-(--ui-text-highlighted) group-hover:text-(--ui-primary)"
                    >
                      <!-- Make the whole card clickable -->
                      <span class="absolute inset-0" aria-hidden="true" />
                      {{ item.collectionTitle || "Untitled collection" }}
                    </NuxtLink>

                    <p
                      v-if="creatorNames(item.creators).length"
                      class="truncate text-sm text-(--ui-text-muted)"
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
                    {{ item.name }}
                  </UBadge>
                </div>

                <p
                  v-if="item.collectionDescription"
                  class="line-clamp-2 text-sm text-(--ui-text-toned)"
                >
                  {{ item.collectionDescription }}
                </p>

                <ul
                  v-if="item.keywords?.length"
                  class="flex flex-wrap items-center gap-1.5"
                >
                  <li
                    v-for="keyword in item.keywords.slice(0, 4)"
                    :key="keyword"
                  >
                    <UBadge color="neutral" variant="soft" size="sm">
                      {{ keyword }}
                    </UBadge>
                  </li>

                  <li
                    v-if="item.keywords.length > 4"
                    class="text-xs text-(--ui-text-muted)"
                  >
                    +{{ item.keywords.length - 4 }} more
                  </li>
                </ul>

                <div
                  class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-(--ui-text-muted)"
                >
                  <UBadge
                    color="neutral"
                    variant="outline"
                    size="sm"
                    :icon="collectionType(item.collection.type).icon"
                  >
                    {{ collectionType(item.collection.type).label }}
                  </UBadge>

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

                  <span class="ml-auto flex items-center gap-4">
                    <span class="flex items-center gap-1.5 tabular-nums">
                      <UIcon name="i-lucide-eye" class="size-3.5" />
                      {{ displayAbbreviatedNumber(item.views) }}
                    </span>

                    <span class="flex items-center gap-1.5 tabular-nums">
                      <UIcon name="i-lucide-star" class="size-3.5" />
                      {{ displayAbbreviatedNumber(item.stars) }}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </UCard>
        </div>

        <div
          v-if="data && data.count > data.pageSize"
          class="mt-8 flex justify-center"
        >
          <UPagination
            :page="page"
            :total="data.count"
            :items-per-page="data.pageSize"
            @update:page="requestNewPage"
          />
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
