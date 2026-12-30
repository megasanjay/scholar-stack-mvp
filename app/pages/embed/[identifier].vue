<script setup lang="ts">
/**
 * A collection's list of resources, for other websites to show in a frame.
 * Only public data and plain links belong here: see isEmbed in
 * server/plugins/securityHeaders.ts.
 */
definePageMeta({ layout: false });

const { identifier } = useRoute().params as { identifier: string };

const { data, error } = await useFetch(
  `/api/discover/collections/${identifier}`,
  {
    // Everything returned is sent along with the page, so keep only what it shows
    transform: (collection) => ({
      id: collection.id,
      name: collection.name,
      title: collection.collectionTitle || "Untitled collection",
      collectionId: collection.collectionId,
      creators: Array.isArray(collection.creators)
        ? (collection.creators as unknown as CollectionCreators)
            .map((creator) => creator.creatorName)
            .join(", ")
        : "",
      image: entityAvatarUrl(
        collection.collection.id,
        withCacheBuster(
          collection.collection.imageUrl,
          collection.collection.updated,
        ),
      ),
      resources: collection.Resource.map((resource) => ({
        id: resource.id,
        title: resource.title || "Untitled resource",
        description: resource.description,
        link: identifierLink(resource.identifierType, resource.identifier),
        color: outputFamily(resource.resourceType).color.tile,
        identifier: resource.identifier,
        identifierType: resource.identifierType,
        type: findResourceType(resource.resourceType),
      })),
    }),
  },
);

if (error.value) {
  const status = error.value.statusCode ?? 500;
  const isMissing = status === 400 || status === 404;

  throw createError({
    fatal: true,
    statusCode: isMissing ? 404 : status,
    statusMessage: isMissing
      ? "Collection not found"
      : "Collection could not be loaded",
  });
}

// A link to one version stays on that version
const viewUrl = computed(() =>
  /^v\d+$/.test(identifier)
    ? `${SITE_URL}/view/${identifier}`
    : `${SITE_URL}/view/c${data.value?.collectionId}`,
);

useSeoMeta({ title: () => data.value?.title, robots: "noindex" });

useHead({ link: [{ href: viewUrl, rel: "canonical" }] });

const recordClick = (resourceId: string) => {
  $fetch(`/api/discover/collections/${data.value?.id}/${resourceId}`, {
    method: "POST",
  }).catch((err) => {
    console.error(err);
  });
};
</script>

<template>
  <main
    v-if="data"
    id="main-content"
    tabindex="-1"
    class="flex min-h-screen flex-col bg-(--ui-bg) outline-none"
  >
    <header
      class="sticky top-0 z-10 flex items-center gap-3 border-b border-(--ui-border) bg-(--ui-bg-muted) px-4 py-3"
    >
      <UAvatar
        :src="data.image"
        alt=""
        icon="i-lucide-layers"
        size="xl"
        class="shrink-0 rounded-lg"
      />

      <div class="min-w-0 flex-1">
        <h1 class="truncate font-semibold text-(--ui-text-highlighted)">
          {{ data.title }}
        </h1>

        <p class="truncate text-xs text-(--ui-text-muted)">
          <template v-if="data.creators">{{ data.creators }} · </template>
          {{ data.resources.length }}
          {{ data.resources.length === 1 ? "resource" : "resources" }} · Version
          {{ data.name }}
        </p>
      </div>

      <UButton
        :to="viewUrl"
        target="_blank"
        rel="noopener"
        size="sm"
        trailing-icon="i-lucide-arrow-up-right"
        aria-label="Open collection"
        class="shrink-0"
      >
        Open
      </UButton>
    </header>

    <ul class="flex-1 divide-y divide-(--ui-border)">
      <li
        v-for="resource in data.resources"
        :key="resource.id"
        class="group relative flex gap-3 px-4 py-3 transition-colors"
        :class="{ 'hover:bg-(--ui-bg-muted)': resource.link }"
      >
        <IconTile
          :icon="resource.type?.icon ?? 'i-lucide-file-question'"
          :color="resource.color"
          size="md"
        />

        <div class="min-w-0 flex-1">
          <!-- The link covers the whole row -->
          <a
            v-if="resource.link"
            :href="resource.link"
            target="_blank"
            rel="noopener"
            class="text-sm font-semibold break-words text-(--ui-text-highlighted) group-hover:underline after:absolute after:inset-0"
            @click="recordClick(resource.id)"
          >
            {{ resource.title }}
          </a>

          <span
            v-else
            class="text-sm font-semibold break-words text-(--ui-text-highlighted)"
          >
            {{ resource.title }}
          </span>

          <p
            v-if="resource.description"
            class="mt-0.5 line-clamp-2 text-xs text-(--ui-text-muted)"
          >
            {{ resource.description }}
          </p>

          <div class="mt-1.5 flex min-w-0 items-center gap-2 text-xs">
            <span
              class="shrink-0 rounded px-1.5 py-0.5 font-medium"
              :class="resource.color"
            >
              {{ resource.type?.label ?? "Other" }}
            </span>

            <span class="truncate font-mono text-(--ui-text-dimmed)">
              <span class="uppercase">{{ resource.identifierType }}</span>
              {{ resource.identifier }}
            </span>
          </div>
        </div>

        <UIcon
          v-if="resource.link"
          name="i-lucide-arrow-up-right"
          class="size-4 shrink-0 text-(--ui-text-dimmed) transition-colors group-hover:text-(--ui-text-highlighted)"
        />
      </li>
    </ul>

    <footer
      class="sticky bottom-0 z-10 border-t border-(--ui-border) bg-(--ui-bg) px-4 py-2 text-xs text-(--ui-text-muted)"
    >
      <a
        :href="viewUrl"
        target="_blank"
        rel="noopener"
        class="inline-flex items-center gap-1.5 hover:underline"
      >
        <img src="/logo/logoicon.svg" alt="" class="size-4" />
        View on {{ APP_NAME }}
      </a>
    </footer>
  </main>
</template>
