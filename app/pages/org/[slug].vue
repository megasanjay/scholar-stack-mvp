<script setup lang="ts">
import dayjs from "dayjs";
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";

definePageMeta({ layout: "public" });

const { slug } = useRoute().params as { slug: string };

const { data, error } = await useFetch<APIResponseOrgProfile>(
  `/api/orgs/${encodeURIComponent(slug)}`,
);

if (error.value) {
  throw createError({
    fatal: true,
    statusCode: error.value.statusCode ?? 404,
    statusMessage: "Organization not found",
  });
}

// A former slug: send links and crawlers to the current one
if (data.value?.redirect) {
  await navigateTo(`/org/${data.value.redirect}`, {
    redirectCode: 301,
    replace: true,
  });
}

const org = computed(() =>
  data.value && "collections" in data.value ? data.value : null,
);

useSeoMeta({
  title: () => org.value?.title || "Organization",
  description: () => org.value?.description || undefined,
});

const collectionType = (type: string) =>
  COLLECTION_TYPE_JSON.find((t) => t.value === type) ?? {
    icon: "mdi:file-question",
    label: "Other",
  };
</script>

<template>
  <UContainer class="flex flex-col gap-8 py-10">
    <!-- v-if stays inside: the page transition needs an element at the root -->
    <template v-if="org">
      <section class="flex items-start gap-4">
        <UAvatar
          alt=""
          size="3xl"
          class="shrink-0 rounded-[25%] bg-transparent"
          :src="entityAvatarUrl(org.id, org.imageUrl)"
        />

        <div class="flex min-w-0 flex-col gap-1">
          <h1 class="truncate text-2xl font-bold">
            {{ org.title || "Untitled organization" }}
          </h1>

          <span class="font-mono text-sm text-(--ui-text-muted)">
            @{{ org.slug }}
          </span>

          <p
            v-if="org.description"
            class="mt-2 max-w-3xl whitespace-pre-line text-(--ui-text-toned)"
          >
            {{ org.description }}
          </p>
        </div>
      </section>

      <section class="flex flex-col gap-4">
        <h2 class="flex items-center gap-2 text-lg font-semibold">
          Collections
          <UBadge color="neutral" variant="subtle" size="sm">
            {{ org.collections.length }}
          </UBadge>
        </h2>

        <div
          v-if="org.collections.length === 0"
          class="rounded-xl border border-dashed border-(--ui-border) p-10 text-center text-sm text-(--ui-text-muted)"
        >
          This organization hasn't published any collections yet.
        </div>

        <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NuxtLink
            v-for="collection in org.collections"
            :key="collection.id"
            :to="`/view/c${collection.id}`"
            class="flex flex-col gap-3 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-5 transition-colors hover:border-(--ui-border-accented)"
          >
            <div class="flex items-center gap-3">
              <UAvatar
                alt=""
                size="lg"
                class="shrink-0 rounded-[25%] bg-transparent"
                :src="entityAvatarUrl(collection.id, collection.imageUrl)"
              />

              <span class="line-clamp-2 font-semibold">
                {{ collection.title || "Untitled collection" }}
              </span>
            </div>

            <p
              v-if="collection.description"
              class="line-clamp-3 text-sm text-(--ui-text-muted)"
            >
              {{ collection.description }}
            </p>

            <div
              class="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-(--ui-text-dimmed)"
            >
              <span class="flex items-center gap-1">
                <UIcon
                  :name="collectionType(collection.type).icon"
                  class="size-3.5"
                  :class="collectionTypeColor(collection.type).text"
                />
                {{ collectionType(collection.type).label }}
              </span>

              <span class="flex items-center gap-1">
                <UIcon name="i-lucide-tag" class="size-3.5" />
                {{ collection.versionName }}
              </span>

              <span v-if="collection.publishedOn">
                {{ dayjs(collection.publishedOn).format("MMM D, YYYY") }}
              </span>

              <span class="flex items-center gap-1">
                <UIcon name="i-lucide-eye" class="size-3.5" />
                {{ fakeViewCount(collection.id) }}
              </span>
            </div>
          </NuxtLink>
        </div>
      </section>
    </template>
  </UContainer>
</template>
