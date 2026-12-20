<script setup lang="ts">
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";

definePageMeta({
  layout: "dashboard-root",
  middleware: ["auth"],
  skeleton: "list",
});

useSeoMeta({
  title: "Starred collections",
});

const toast = useToast();
const { $dayjs } = useNuxtApp();

const { data, error, status } = await useFetch("/api/user/starred", {
  key: "starred-collections",
});

watch(
  error,
  (value) => {
    if (!value) return;

    console.error(value);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your starred collections",
      icon: "i-lucide-circle-alert",
    });
  },
  { immediate: true },
);

const collections = computed(() => data.value ?? []);

const isLoading = computed(() => status.value === "pending" && !data.value);

// Unstarred items stay on the page until it is left, so a misclick can be undone
const unstarred = ref(new Set<number>());
const busy = ref(new Set<number>());

const toggleStar = async (id: number) => {
  if (busy.value.has(id)) return;

  const starring = unstarred.value.has(id);

  busy.value.add(id);

  try {
    await $fetch(`/api/discover/collections/${id}/star`, {
      method: starring ? "POST" : "DELETE",
    });

    if (starring) {
      unstarred.value.delete(id);
    } else {
      unstarred.value.add(id);
    }
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: starring
        ? "We couldn't star this collection"
        : "We couldn't unstar this collection",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    busy.value.delete(id);
  }
};

const typeOption = (value: string) =>
  COLLECTION_TYPE_JSON.find((option) => option.value === value) ?? {
    icon: "bi:collection-fill",
    label: "Other",
  };

const creatorLine = (names: string[]) => {
  if (names.length <= 3) return names.join("; ");

  return `${names.slice(0, 3).join("; ")} +${names.length - 3} more`;
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Starred collections"
        description="Collections you have starred in the catalog, most recent first."
      />

      <UPageBody>
        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="We couldn't load your starred collections"
          description="Please try again in a moment."
        />

        <div v-else-if="isLoading" class="flex flex-col gap-4">
          <UCard v-for="n in 3" :key="n">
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

        <UCard v-else-if="!collections.length">
          <div class="flex flex-col items-center gap-3 py-10 text-center">
            <PictureTiles
              :tiles="[
                exampleOutputs.dataset,
                { color: iconColors.amber.tile, icon: 'i-lucide-star' },
                exampleOutputs.paper,
              ]"
            />

            <div>
              <h2 class="font-semibold">No starred collections yet</h2>

              <p class="text-sm text-(--ui-text-muted)">
                Star a collection in the catalog to find it here later.
              </p>
            </div>

            <UButton
              to="/view"
              color="neutral"
              variant="outline"
              icon="i-lucide-library"
              label="Browse the catalog"
            />
          </div>
        </UCard>

        <div v-else class="flex flex-col gap-4">
          <p class="text-sm text-(--ui-text-muted) tabular-nums">
            {{ collections.length }}
            {{ collections.length === 1 ? "collection" : "collections" }}
          </p>

          <UCard
            v-for="item in collections"
            :key="item.id"
            class="group relative transition-colors hover:bg-(--ui-bg-elevated)/50"
            :class="{ 'opacity-60': unstarred.has(item.id) }"
          >
            <div class="flex gap-4">
              <UAvatar
                :src="entityAvatarUrl(item.id, item.imageUrl)"
                :alt="item.title"
                size="xl"
                class="hidden shrink-0 rounded-[25%] bg-transparent sm:flex"
              />

              <div class="flex min-w-0 flex-1 flex-col gap-2">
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
                      class="truncate text-sm text-(--ui-text-muted)"
                    >
                      {{ creatorLine(item.creators) }}
                    </p>
                  </div>

                  <UButton
                    class="relative z-10 shrink-0"
                    size="sm"
                    color="neutral"
                    variant="outline"
                    :icon="
                      unstarred.has(item.id)
                        ? 'i-material-symbols-star-outline-rounded'
                        : 'i-material-symbols-star-rounded'
                    "
                    :ui="{
                      leadingIcon: unstarred.has(item.id)
                        ? ''
                        : 'text-amber-400',
                    }"
                    :loading="busy.has(item.id)"
                    :aria-label="
                      unstarred.has(item.id)
                        ? `Star ${item.title}`
                        : `Starred ${item.title}, remove star`
                    "
                    :label="unstarred.has(item.id) ? 'Star' : 'Starred'"
                    @click="toggleStar(item.id)"
                  />
                </div>

                <p
                  v-if="item.description"
                  class="line-clamp-2 text-sm text-(--ui-text-toned)"
                >
                  {{ item.description }}
                </p>

                <div
                  class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-(--ui-text-muted)"
                >
                  <UBadge
                    color="neutral"
                    variant="outline"
                    size="sm"
                    :icon="typeOption(item.type).icon"
                    :ui="{ leadingIcon: collectionTypeColor(item.type).text }"
                  >
                    {{ typeOption(item.type).label }}
                  </UBadge>

                  <UBadge
                    color="success"
                    variant="subtle"
                    size="sm"
                    icon="i-lucide-tag"
                    class="font-mono"
                  >
                    {{ item.versionName }}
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

                  <UTooltip
                    :text="
                      $dayjs(item.starredOn).format('MMMM D, YYYY - h:mm A')
                    "
                  >
                    <span class="relative z-10 flex items-center gap-1.5">
                      <UIcon name="i-lucide-star" class="size-3.5" />
                      Starred {{ $dayjs(item.starredOn).fromNow() }}
                    </span>
                  </UTooltip>

                  <UTooltip text="People who starred this">
                    <span
                      class="relative z-10 ml-auto flex items-center gap-1.5 tabular-nums"
                    >
                      <UIcon name="i-lucide-users" class="size-3.5" />
                      {{
                        displayAbbreviatedNumber(
                          item.stars - (unstarred.has(item.id) ? 1 : 0),
                        )
                      }}
                      <span class="sr-only">people starred this</span>
                    </span>
                  </UTooltip>
                </div>
              </div>
            </div>
          </UCard>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
