<script setup lang="ts">
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "collection",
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
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

useSeoMeta({
  title: () => collection.value?.title || "Collection",
});

const { collectionPermissionAbility } =
  await useCollectionPermission(collectionid);

const canEdit = computed(() =>
  collectionPermissionAbility.value.includes("edit"),
);

const RESOURCE_PREVIEW_LIMIT = 5;

const collectionType = computed(
  () =>
    COLLECTION_TYPE_JSON.find(
      (type) => type.value === collection.value?.type,
    ) ?? {
      icon: "bi:collection-fill",
      label: "Other",
      value: "other",
    },
);

const selectResourceType = (type: string) =>
  RESOURCE_TYPE_JSON.find((resourceType) => resourceType.value === type) ?? {
    icon: "mdi:file-question",
    label: "Unknown",
    value: "unknown",
  };

const status = computed(() => {
  const version = collection.value?.version;

  if (version?.published) {
    return {
      label: version.name ? `Published · ${version.name}` : "Published",
      color: "success" as const,
      icon: "i-lucide-circle-check",
    };
  }

  return {
    label: "Draft",
    color: "neutral" as const,
    icon: "i-lucide-file-pen-line",
  };
});

// Resources marked for deletion in the draft are still returned; hide them
const activeResources = computed(
  () =>
    collection.value?.resources.filter(
      (resource) => resource.action !== "delete",
    ) ?? [],
);

const recentResources = computed(() =>
  [...activeResources.value]
    .sort(
      (a, b) => new Date(b.updated).getTime() - new Date(a.updated).getTime(),
    )
    .slice(0, RESOURCE_PREVIEW_LIMIT),
);

const resourceTypeCount = computed(
  () =>
    new Set(activeResources.value.map((resource) => resource.resourceType))
      .size,
);

const basePath = computed(() => `/collections/${collectionid}`);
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
              :src="
                withCacheBuster(collection?.imageUrl, collection?.updated) ||
                entityAvatarUrl(collection?.id)
              "
              :alt="collection?.title"
            />

            <div class="flex min-w-0 flex-col gap-2">
              <span
                class="truncate"
                :class="{ 'text-(--ui-text-muted) italic': !collection?.title }"
              >
                {{ collection?.title || "Untitled collection" }}
              </span>

              <div class="flex flex-wrap items-center gap-2">
                <UBadge
                  :color="status.color"
                  :icon="status.icon"
                  variant="subtle"
                  size="sm"
                >
                  {{ status.label }}
                </UBadge>

                <UBadge
                  color="neutral"
                  variant="outline"
                  size="sm"
                  :icon="collectionType.icon"
                >
                  {{ collectionType.label }}
                </UBadge>

                <UBadge
                  :color="collection?.private ? 'warning' : 'neutral'"
                  variant="outline"
                  size="sm"
                  :icon="
                    collection?.private ? 'i-lucide-lock' : 'i-lucide-globe'
                  "
                >
                  {{ collection?.private ? "Private" : "Public" }}
                </UBadge>
              </div>
            </div>
          </div>
        </template>

        <template #links>
          <UButton
            icon="i-lucide-external-link"
            :to="`/view/c${collection?.id}`"
            target="_blank"
          >
            <span class="w-max">View in catalog</span>
          </UButton>
        </template>
      </UPageHeader>

      <UPageBody>
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <!-- Main column -->
          <div class="flex flex-col gap-6 lg:col-span-2">
            <!-- Stats -->
            <div class="grid grid-cols-3 gap-4">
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
                  Resource types
                </span>

                <span class="text-2xl font-semibold">
                  {{ resourceTypeCount }}
                </span>
              </div>

              <div
                class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
              >
                <span class="text-xs text-(--ui-text-muted)">Version</span>

                <span class="truncate text-2xl font-semibold">
                  {{
                    collection?.version?.published
                      ? collection.version.name
                      : "Draft"
                  }}
                </span>
              </div>
            </div>

            <!-- What the collection is made of -->
            <UCard v-if="activeResources.length">
              <h2 class="mb-4 font-semibold">What's inside</h2>

              <ResourceMix
                :types="activeResources.map(({ resourceType }) => resourceType)"
              />
            </UCard>

            <!-- About -->
            <UCard>
              <template #header>
                <div class="flex items-center justify-between">
                  <h2 class="font-semibold">About</h2>

                  <UButton
                    v-if="canEdit"
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-pencil"
                    :to="`${basePath}/settings`"
                  >
                    Edit
                  </UButton>
                </div>
              </template>

              <MarkdownRender
                v-if="collection?.description"
                :content="collection.description"
              />

              <div
                v-else
                class="flex flex-col items-center gap-2 py-6 text-center"
              >
                <UIcon
                  name="i-lucide-text"
                  class="size-6 text-(--ui-text-dimmed)"
                />

                <p class="text-sm text-(--ui-text-muted)">
                  No description yet. Add one so others know what this
                  collection is about.
                </p>
              </div>
            </UCard>

            <!-- Recent resources -->
            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <h2 class="font-semibold">Recent resources</h2>

                    <UBadge color="neutral" variant="subtle" size="sm">
                      {{ activeResources.length }}
                    </UBadge>
                  </div>

                  <UButton
                    v-if="activeResources.length"
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    trailing-icon="i-lucide-arrow-right"
                    :to="`${basePath}/resources`"
                  >
                    View all
                  </UButton>
                </div>
              </template>

              <ul
                v-if="recentResources.length"
                class="divide-y divide-(--ui-border)"
              >
                <li v-for="resource in recentResources" :key="resource.id">
                  <NuxtLink
                    :to="`${basePath}/resources/${resource.id}`"
                    class="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-(--ui-bg-elevated)/50 sm:px-6"
                  >
                    <IconTile
                      :icon="selectResourceType(resource.resourceType).icon"
                      :color="outputFamily(resource.resourceType).color.tile"
                      size="md"
                    />

                    <div class="flex min-w-0 flex-1 flex-col">
                      <span
                        class="truncate text-sm font-medium transition-colors group-hover:text-(--ui-primary)"
                        :class="{
                          'text-(--ui-text-muted) italic': !resource.title,
                        }"
                      >
                        {{ resource.title || "Untitled resource" }}
                      </span>

                      <span class="truncate text-xs text-(--ui-text-muted)">
                        {{ selectResourceType(resource.resourceType).label }}
                        <template v-if="resource.identifier">
                          · {{ resource.identifier }}
                        </template>
                      </span>
                    </div>

                    <UBadge
                      v-if="resource.action === 'create'"
                      color="success"
                      variant="subtle"
                      size="sm"
                    >
                      New
                    </UBadge>

                    <UBadge
                      v-else-if="resource.action === 'update'"
                      color="info"
                      variant="subtle"
                      size="sm"
                    >
                      Updated
                    </UBadge>

                    <UIcon
                      name="i-lucide-chevron-right"
                      class="size-4 shrink-0 text-(--ui-text-dimmed) transition-transform group-hover:translate-x-0.5"
                    />
                  </NuxtLink>
                </li>
              </ul>

              <div
                v-else
                class="flex flex-col items-center gap-3 px-4 py-10 text-center"
              >
                <PictureTiles />

                <p class="font-medium">No resources yet</p>

                <p class="max-w-sm text-sm text-(--ui-text-muted)">
                  Add papers, datasets, software and other outputs to build out
                  this collection.
                </p>

                <UButton
                  v-if="canEdit"
                  color="primary"
                  variant="soft"
                  icon="mdi:plus"
                  class="mt-1"
                  :to="`${basePath}/resources/new`"
                >
                  Add a resource
                </UButton>
              </div>
            </UCard>
          </div>

          <!-- Sidebar -->
          <div class="flex flex-col gap-6">
            <UCard>
              <template #header>
                <h2 class="font-semibold">Details</h2>
              </template>

              <dl class="flex flex-col gap-4 text-sm">
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-(--ui-text-muted)">Type</dt>

                  <dd class="flex items-center gap-1.5 font-medium">
                    <UIcon
                      :name="collectionType.icon"
                      class="size-4"
                      :class="collectionTypeColor(collectionType.value).text"
                    />
                    {{ collectionType.label }}
                  </dd>
                </div>

                <div class="flex items-center justify-between gap-3">
                  <dt class="text-(--ui-text-muted)">Visibility</dt>

                  <dd class="font-medium">
                    {{ collection?.private ? "Private" : "Public" }}
                  </dd>
                </div>

                <div
                  v-if="collection?.version?.publishedOn"
                  class="flex items-center justify-between gap-3"
                >
                  <dt class="text-(--ui-text-muted)">Published</dt>

                  <dd
                    class="font-medium"
                    :title="
                      $dayjs(collection.version.publishedOn).format(
                        'MMMM D, YYYY h:mm A',
                      )
                    "
                  >
                    {{ displayLongDate(collection.version.publishedOn) }}
                  </dd>
                </div>

                <div class="flex items-center justify-between gap-3">
                  <dt class="text-(--ui-text-muted)">Created</dt>

                  <dd
                    class="font-medium"
                    :title="
                      $dayjs(collection?.created).format('MMMM D, YYYY h:mm A')
                    "
                  >
                    {{ displayLongDate(collection?.created as string) }}
                  </dd>
                </div>

                <div class="flex items-center justify-between gap-3">
                  <dt class="text-(--ui-text-muted)">Last updated</dt>

                  <dd
                    class="font-medium"
                    :title="
                      $dayjs(collection?.updated).format('MMMM D, YYYY h:mm A')
                    "
                  >
                    {{ $dayjs(collection?.updated).fromNow() }}
                  </dd>
                </div>
              </dl>
            </UCard>

            <UButton
              v-if="canEdit && !collection?.version?.published"
              block
              size="lg"
              icon="i-lucide-rocket"
              :to="`${basePath}/publish`"
            >
              Review &amp; publish
            </UButton>

            <p
              v-if="activeResources.length === 0 && canEdit"
              class="-mt-3 text-center text-xs text-(--ui-text-dimmed)"
            >
              Add at least one resource before publishing
            </p>
          </div>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
