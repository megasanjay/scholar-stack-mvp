<script setup lang="ts">
import { useClipboard } from "@vueuse/core";
import { useQRCode } from "@vueuse/integrations/useQRCode";
import type { TabsItem } from "@nuxt/ui";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";
import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";

definePageMeta({ layout: "public" });

const { loggedIn } = useUserSession();
const toast = useToast();
const route = useRoute();
const router = useRouter();
const { $dayjs } = useNuxtApp();

const { identifier } = route.params as { identifier: string };

/* -------------------------------------------------------------------------- */
/*                                    Data                                    */
/* -------------------------------------------------------------------------- */

const { data, error } = await useFetch(
  `/api/discover/collections/${identifier}`,
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load the collection",
    icon: "material-symbols:error",
  });
}

useSeoMeta({
  title: () => data.value?.collectionTitle || "Collection",
  description: () => data.value?.collectionDescription?.slice(0, 160),
});

const collectionId = computed(() => data.value?.collection.id);
const resources = computed(() => data.value?.Resource ?? []);
const versions = computed(() => (data.value?.Versions as Version[]) ?? []);

const creators = computed(() =>
  Array.isArray(data.value?.creators)
    ? (data.value.creators as unknown as CollectionCreators)
    : [],
);

const internalRelations = computed(
  () =>
    (data.value?.InternalRelation as unknown as CatalogInternalRelation[]) ??
    [],
);

const externalRelations = computed(
  () =>
    (data.value?.ExternalRelation as unknown as CatalogExternalRelation[]) ??
    [],
);

// Each internal relation is stored twice (once as its mirror), so only list
// the original when counting or listing them
const listedInternalRelations = computed(() =>
  internalRelations.value.filter((relation) => !relation.mirror),
);

const relationCount = computed(
  () => listedInternalRelations.value.length + externalRelations.value.length,
);

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const resourceType = (type: string) => {
  const match = RESOURCE_TYPE_JSON.find(
    (option) => option.value.toLowerCase() === type?.toLowerCase(),
  );

  return match
    ? { icon: match.icon, label: match.label }
    : { icon: "i-lucide-file-question", label: "Other" };
};

const collectionType = (type: string) =>
  COLLECTION_TYPE_JSON.find((option) => option.value === type) ?? {
    icon: "bi:collection-fill",
    label: "Other",
  };

const relationLabel = (type: string) =>
  RELATION_TYPE_JSON.find((option) => option.value === type)?.label ?? type;

const resourceTitle = (id: string) =>
  resources.value.find((resource) => resource.id === id)?.title ||
  "Untitled resource";

/** Where a resource identifier resolves to, or undefined for an unsafe URL */
const resolveIdentifier = (type: string, value: string) =>
  type === "url"
    ? safeHttpUrl(value)
    : `https://identifiers.org/${type}/${value}`;

const SITE_URL = "https://sciconnect.io";

const collectionUrl = computed(() => `${SITE_URL}/view/c${collectionId.value}`);
const versionUrl = computed(() => `${SITE_URL}/view/v${data.value?.id}`);
const collectionDoi = computed(
  () => `10.5281/sciconnect.${collectionId.value}`,
);
const versionDoi = computed(
  () => `10.5281/sciconnect.${collectionId.value}.${data.value?.id}`,
);

/* -------------------------------------------------------------------------- */
/*                                    Tabs                                    */
/* -------------------------------------------------------------------------- */

const tabItems = computed<TabsItem[]>(() => [
  {
    label: "Resources",
    value: "resources",
    icon: "i-lucide-layers",
    slot: "resources" as const,
    badge: {
      label: String(resources.value.length),
      color: "neutral",
      variant: "subtle",
    },
  },
  {
    label: "Relations",
    value: "relations",
    icon: "i-lucide-waypoints",
    slot: "relations" as const,
    badge: {
      label: String(relationCount.value),
      color: "neutral",
      variant: "subtle",
    },
  },
  {
    label: "Changelog",
    value: "changelog",
    icon: "i-lucide-history",
    slot: "changelog" as const,
  },
  {
    label: "Versions",
    value: "versions",
    icon: "i-lucide-git-branch",
    slot: "versions" as const,
    badge: {
      label: String(versions.value.length),
      color: "neutral",
      variant: "subtle",
    },
  },
  {
    label: "Cite & share",
    value: "links",
    icon: "i-lucide-link",
    slot: "links" as const,
  },
  {
    label: "Impact",
    value: "impact",
    icon: "i-lucide-chart-no-axes-column",
    slot: "impact" as const,
  },
]);

// Keep the open tab in the URL so it can be shared and survives a reload
const activeTab = computed({
  get: () => {
    const tab = String(route.query.tab ?? "resources");

    return tabItems.value.some((item) => item.value === tab)
      ? tab
      : "resources";
  },
  set: (tab: string) => {
    router.replace({
      query: { ...route.query, tab: tab === "resources" ? undefined : tab },
    });
  },
});

/* -------------------------------------------------------------------------- */
/*                                  Resources                                 */
/* -------------------------------------------------------------------------- */

const resourceSearch = ref("");

const groupedResources = computed(() => {
  const query = resourceSearch.value.trim().toLowerCase();

  const matches = resources.value.filter(
    (resource) =>
      !query ||
      resource.title.toLowerCase().includes(query) ||
      resource.description.toLowerCase().includes(query) ||
      resource.identifier.toLowerCase().includes(query),
  );

  const groups = new Map<string, typeof matches>();

  for (const resource of matches) {
    const key = resource.resourceType || "other";

    groups.set(key, [...(groups.get(key) ?? []), resource]);
  }

  return [...groups.entries()]
    .map(([type, items]) => ({
      type,
      ...resourceType(type),
      items: items.sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      ),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
});

const recordClick = (resourceId: string) => {
  if (!resources.value.some((resource) => resource.id === resourceId)) return;

  $fetch(`/api/discover/collections/${data.value?.id}/${resourceId}`, {
    method: "POST",
  }).catch((error) => {
    console.error(error);
  });
};

/* -------------------------------------------------------------------------- */
/*                                    Stars                                   */
/* -------------------------------------------------------------------------- */

const starLoading = ref(false);
const starredStatus = ref(false);
const starCount = ref(0);

const { data: starStatusData, error: starStatusError } = await useFetch(
  `/api/discover/collections/${collectionId.value}/star`,
);

if (starStatusError.value) {
  console.error(starStatusError.value);
}

if (starStatusData.value) {
  starredStatus.value = starStatusData.value.starred;
  starCount.value = starStatusData.value.starCount;
}

const toggleStar = async () => {
  if (!loggedIn.value) {
    await navigateTo("/login");

    return;
  }

  const starring = !starredStatus.value;

  starLoading.value = true;

  try {
    await $fetch(`/api/discover/collections/${collectionId.value}/star`, {
      method: starring ? "POST" : "DELETE",
    });

    starredStatus.value = starring;
    starCount.value += starring ? 1 : -1;
  } catch (error) {
    console.error(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: starring
        ? "We couldn't star this collection"
        : "We couldn't unstar this collection",
      icon: "material-symbols:error",
    });
  } finally {
    starLoading.value = false;
  }
};

/* -------------------------------------------------------------------------- */
/*                              Copy, QR, export                              */
/* -------------------------------------------------------------------------- */

const { copy, isSupported: clipboardSupported } = useClipboard({
  legacy: true,
});

const copyToClipboard = async (text: string, what = "Link") => {
  if (!clipboardSupported.value) {
    toast.add({
      title: "Copying isn't supported in this browser",
      color: "error",
      icon: "material-symbols:error",
    });

    return;
  }

  await copy(text);

  toast.add({
    title: `${what} copied`,
    description: text,
    color: "success",
    icon: "material-symbols:check-circle",
  });
};

const qrOpen = ref(false);
const qrTarget = ref("");
const qrTitle = ref("");
const qrcode = useQRCode(qrTarget, { margin: 1, width: 320 });

const showQRCode = (url: string, title: string) => {
  qrTarget.value = url;
  qrTitle.value = title;
  qrOpen.value = true;
};

const downloadQRCode = () => {
  const link = document.createElement("a");

  link.download = `${qrTitle.value.replace(/\W+/g, "-").toLowerCase()}-qr.png`;
  link.href = qrcode.value;
  link.click();
};

const exportCollection = () => {
  if (!data.value) return;

  const exportData = {
    title: data.value.collectionTitle,
    changelog: data.value.changelog,
    creators: data.value.creators,
    description: data.value.collectionDescription,
    imageUrl: data.value.collection.imageUrl,
    relations: {
      external: externalRelations.value.map((relation) => ({
        resourceType: relation.resourceType,
        sourceId: relation.sourceId,
        target: relation.target,
        targetType: relation.targetType,
        type: relation.type,
      })),
      internal: internalRelations.value.map((relation) => ({
        mirror: relation.mirror,
        resourceType: relation.resourceType,
        sourceId: relation.sourceId,
        targetId: relation.targetId,
        type: relation.type,
      })),
    },
    resources: resources.value.map((resource) => ({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      identifier: resource.identifier,
      identifierType: resource.identifierType,
      resourceType: resource.resourceType,
      versionLabel: resource.versionLabel,
    })),
    type: data.value.collection.type,
    version: data.value.name,
  };

  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${data.value.collectionTitle}.json`;
  link.click();

  // prevent issues with slower devices
  setTimeout(() => URL.revokeObjectURL(url), 100);
};

/* -------------------------------------------------------------------------- */
/*                               Cite and share                               */
/* -------------------------------------------------------------------------- */

const linkGroups = computed(() => [
  {
    title: "This version",
    icon: "i-lucide-tag",
    description: `Always resolves to version ${data.value?.name}, even after newer versions are published. Use these when citing.`,
    links: [
      {
        label: "DOI",
        icon: "i-simple-icons-doi",
        display: versionDoi.value,
        url: `https://doi.org/${versionDoi.value}`,
      },
      {
        label: "URL",
        icon: "i-lucide-link",
        display: versionUrl.value,
        url: versionUrl.value,
      },
    ],
  },
  {
    title: "Latest version",
    icon: "i-lucide-layers",
    description:
      "Always resolves to the newest published version of this collection.",
    links: [
      {
        label: "DOI",
        icon: "i-simple-icons-doi",
        display: collectionDoi.value,
        url: `https://doi.org/${collectionDoi.value}`,
      },
      {
        label: "URL",
        icon: "i-lucide-link",
        display: collectionUrl.value,
        url: collectionUrl.value,
      },
    ],
  },
]);

const citation = computed(() => {
  const names = creators.value.map((creator) => creator.creatorName).join("; ");
  const year = data.value?.publishedOn
    ? $dayjs(data.value.publishedOn).format("YYYY")
    : "n.d.";

  return `${names ? `${names}. ` : ""}(${year}). ${data.value?.collectionTitle} (Version ${data.value?.name}) [Collection]. SciConnect. https://doi.org/${versionDoi.value}`;
});
</script>

<template>
  <UContainer>
    <UPage>
      <UPageBody>
        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="We couldn't load this collection"
          description="It may be private, unpublished, or the link may be wrong."
          :actions="[
            {
              label: 'Browse the catalog',
              to: '/view',
              color: 'neutral',
              variant: 'outline',
            },
          ]"
        />

        <template v-else-if="data">
          <UAlert
            v-if="!data.isLatestVersion"
            color="warning"
            variant="subtle"
            icon="i-lucide-info"
            title="You're viewing an older version"
            :description="`A newer version of this collection has been published since ${data.name}.`"
            orientation="horizontal"
            :actions="[
              {
                label: 'Go to latest version',
                to: `/view/c${collectionId}`,
                color: 'warning',
                variant: 'solid',
                trailingIcon: 'i-lucide-arrow-right',
              },
            ]"
            class="mb-8"
          />

          <!-- Header -->
          <header class="flex flex-col gap-6 lg:flex-row lg:items-start">
            <NuxtImg
              v-if="data.collection.imageUrl"
              :src="
                withCacheBuster(
                  data.collection.imageUrl,
                  data.collection.updated,
                )
              "
              :alt="data.collectionTitle"
              class="size-24 shrink-0 rounded-xl object-cover ring-1 ring-(--ui-border) sm:size-28"
            />

            <div class="flex min-w-0 flex-1 flex-col gap-3">
              <div
                class="flex flex-wrap items-center gap-2 text-sm text-(--ui-text-muted)"
              >
                <UBadge
                  color="neutral"
                  variant="outline"
                  :icon="collectionType(data.collection.type).icon"
                >
                  {{ collectionType(data.collection.type).label }}
                </UBadge>

                <UBadge
                  color="success"
                  variant="subtle"
                  icon="i-lucide-tag"
                  class="font-mono"
                >
                  {{ data.name || "N/A" }}
                </UBadge>

                <UBadge
                  v-if="data.isLatestVersion"
                  color="primary"
                  variant="subtle"
                >
                  Latest
                </UBadge>

                <UTooltip
                  v-if="data.publishedOn"
                  :text="
                    $dayjs(data.publishedOn).format('MMMM D, YYYY - h:mm A')
                  "
                >
                  <span class="flex items-center gap-1.5">
                    <UIcon name="i-lucide-calendar" class="size-4" />
                    Published
                    {{ $dayjs(data.publishedOn).format("MMM D, YYYY") }}
                  </span>
                </UTooltip>
              </div>

              <h1
                class="text-3xl font-bold text-pretty text-(--ui-text-highlighted) sm:text-4xl"
              >
                {{ data.collectionTitle || "Untitled collection" }}
              </h1>

              <ul
                v-if="creators.length"
                class="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm"
              >
                <li
                  v-for="(creator, index) in creators"
                  :key="creator.creatorIndex ?? index"
                >
                  <UTooltip
                    :text="creator.affiliation || 'No affiliation provided'"
                  >
                    <span
                      class="cursor-help text-(--ui-text-toned) underline decoration-(--ui-border-accented) decoration-dotted underline-offset-4 hover:text-(--ui-text-highlighted)"
                      >{{ creator.creatorName }}</span
                    >
                  </UTooltip>

                  <span
                    v-if="index < creators.length - 1"
                    class="text-(--ui-text-dimmed)"
                    >;</span
                  >
                </li>
              </ul>
            </div>

            <!-- Actions -->
            <div class="flex shrink-0 flex-col gap-3 lg:items-end">
              <div class="flex items-center gap-2">
                <UFieldGroup>
                  <UTooltip
                    :text="
                      loggedIn
                        ? starredStatus
                          ? 'Remove your star'
                          : 'Star this collection'
                        : 'Sign in to star this collection'
                    "
                  >
                    <UButton
                      color="neutral"
                      variant="outline"
                      :icon="
                        starredStatus
                          ? 'i-material-symbols-star-rounded'
                          : 'i-material-symbols-star-outline-rounded'
                      "
                      :loading="starLoading"
                      :ui="{
                        leadingIcon: starredStatus ? 'text-amber-400' : '',
                      }"
                      @click="toggleStar"
                    >
                      {{ starredStatus ? "Starred" : "Star" }}
                    </UButton>
                  </UTooltip>

                  <UBadge
                    color="neutral"
                    variant="outline"
                    size="lg"
                    class="tabular-nums"
                  >
                    {{ displayAbbreviatedNumber(starCount) }}
                  </UBadge>
                </UFieldGroup>

                <UButton
                  color="neutral"
                  variant="outline"
                  icon="i-lucide-download"
                  @click="exportCollection"
                >
                  Export JSON
                </UButton>
              </div>

              <div
                class="flex items-center gap-4 text-sm text-(--ui-text-muted) tabular-nums"
              >
                <span class="flex items-center gap-1.5">
                  <UIcon name="i-lucide-eye" class="size-4" />
                  {{ displayAbbreviatedNumber(data.views || 0) }}
                  {{ data.views === 1 ? "view" : "views" }}
                </span>

                <span class="flex items-center gap-1.5">
                  <UIcon name="i-lucide-layers" class="size-4" />
                  {{ resources.length }}
                  {{ resources.length === 1 ? "resource" : "resources" }}
                </span>
              </div>
            </div>
          </header>

          <div class="mt-6 max-w-4xl">
            <MarkdownRender
              v-if="data.collectionDescription"
              :content="data.collectionDescription"
              size="base"
            />

            <p v-else class="text-(--ui-text-muted) italic">
              No description provided.
            </p>
          </div>

          <!-- Tabs -->
          <UTabs
            v-model="activeTab"
            :items="tabItems"
            variant="link"
            class="mt-10 w-full gap-6"
            :ui="{
              // The link indicator sits 1px below the list by default, which
              // makes the scrolling list overflow vertically
              list: 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
              indicator: 'bottom-0',
              trigger: 'cursor-pointer shrink-0',
            }"
          >
            <!-- Resources -->
            <template #resources>
              <div class="flex flex-col gap-8">
                <UInput
                  v-if="resources.length > 5"
                  v-model="resourceSearch"
                  icon="i-lucide-search"
                  placeholder="Filter resources by title, description or identifier…"
                  class="w-full sm:max-w-md"
                >
                  <template v-if="resourceSearch" #trailing>
                    <UButton
                      color="neutral"
                      variant="link"
                      size="sm"
                      icon="i-lucide-x"
                      aria-label="Clear filter"
                      @click="resourceSearch = ''"
                    />
                  </template>
                </UInput>

                <UCard v-if="!groupedResources.length">
                  <div
                    class="flex flex-col items-center gap-3 py-10 text-center"
                  >
                    <UIcon
                      name="i-lucide-layers"
                      class="size-8 text-(--ui-text-dimmed)"
                    />

                    <p class="text-sm text-(--ui-text-muted)">
                      {{
                        resourceSearch
                          ? "No resources match your filter."
                          : "This version has no resources."
                      }}
                    </p>
                  </div>
                </UCard>

                <section
                  v-for="group in groupedResources"
                  :key="group.type"
                  class="flex flex-col gap-3"
                >
                  <h2
                    class="flex items-center gap-2 text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                  >
                    <UIcon :name="group.icon" class="size-4" />
                    {{ group.label }}
                    <span class="font-normal tabular-nums">
                      ({{ group.items.length }})
                    </span>
                  </h2>

                  <UCard :ui="{ body: 'p-0 sm:p-0' }">
                    <ul class="divide-y divide-(--ui-border)">
                      <li
                        v-for="resource in group.items"
                        :key="resource.id"
                        class="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-6"
                      >
                        <div
                          class="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-(--ui-bg-elevated) sm:flex"
                        >
                          <UIcon
                            :name="group.icon"
                            class="size-5 text-(--ui-text-toned)"
                          />
                        </div>

                        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                          <div class="flex flex-wrap items-center gap-2">
                            <h3
                              class="font-semibold text-(--ui-text-highlighted)"
                            >
                              {{ resource.title || "Untitled resource" }}
                            </h3>

                            <UBadge
                              v-if="resource.versionLabel"
                              color="neutral"
                              variant="subtle"
                              size="sm"
                              class="font-mono"
                            >
                              {{ resource.versionLabel }}
                            </UBadge>
                          </div>

                          <p
                            v-if="resource.description"
                            class="line-clamp-3 text-sm text-(--ui-text-toned)"
                          >
                            {{ resource.description }}
                          </p>

                          <div
                            class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"
                          >
                            <span
                              class="flex min-w-0 items-center gap-1.5 text-(--ui-text-muted)"
                            >
                              <UBadge
                                color="neutral"
                                variant="outline"
                                size="sm"
                                class="font-mono uppercase"
                              >
                                {{ resource.identifierType || "none" }}
                              </UBadge>

                              <ULink
                                v-if="
                                  resolveIdentifier(
                                    resource.identifierType,
                                    resource.identifier,
                                  )
                                "
                                :to="
                                  resolveIdentifier(
                                    resource.identifierType,
                                    resource.identifier,
                                  )
                                "
                                target="_blank"
                                class="truncate font-mono text-xs"
                                @click="recordClick(resource.id)"
                              >
                                {{ resource.identifier }}
                              </ULink>

                              <span v-else class="truncate font-mono text-xs">
                                {{ resource.identifier }}
                              </span>
                            </span>

                            <DiscoverResourceMetrics
                              :resource-type="resource.resourceType"
                              :clicks="resource.clicks"
                            />
                          </div>
                        </div>

                        <div class="flex shrink-0 items-center gap-1">
                          <UTooltip text="Copy link">
                            <UButton
                              color="neutral"
                              variant="ghost"
                              size="sm"
                              icon="i-lucide-copy"
                              aria-label="Copy link"
                              :disabled="
                                !resolveIdentifier(
                                  resource.identifierType,
                                  resource.identifier,
                                )
                              "
                              @click="
                                copyToClipboard(
                                  resolveIdentifier(
                                    resource.identifierType,
                                    resource.identifier,
                                  ) ?? '',
                                )
                              "
                            />
                          </UTooltip>

                          <UButton
                            color="neutral"
                            variant="outline"
                            size="sm"
                            trailing-icon="i-lucide-arrow-up-right"
                            :to="
                              resolveIdentifier(
                                resource.identifierType,
                                resource.identifier,
                              )
                            "
                            :disabled="
                              !resolveIdentifier(
                                resource.identifierType,
                                resource.identifier,
                              )
                            "
                            target="_blank"
                            @click="recordClick(resource.id)"
                          >
                            Open
                          </UButton>
                        </div>
                      </li>
                    </ul>
                  </UCard>
                </section>
              </div>
            </template>

            <!-- Relations -->
            <template #relations>
              <UCard v-if="!relationCount">
                <div class="flex flex-col items-center gap-3 py-10 text-center">
                  <UIcon
                    name="i-lucide-waypoints"
                    class="size-8 text-(--ui-text-dimmed)"
                  />

                  <p class="text-sm text-(--ui-text-muted)">
                    No relations have been added between these resources.
                  </p>
                </div>
              </UCard>

              <div v-else class="flex flex-col gap-6">
                <UCard
                  :ui="{ body: 'p-0 sm:p-0', header: 'px-4 py-3 sm:px-6' }"
                  class="overflow-hidden"
                >
                  <template #header>
                    <div
                      class="flex flex-wrap items-center justify-between gap-2"
                    >
                      <h2 class="font-semibold">Relations graph</h2>

                      <span
                        class="flex items-center gap-4 text-xs text-(--ui-text-muted) tabular-nums"
                      >
                        <span>
                          {{ listedInternalRelations.length }} within the
                          collection
                        </span>

                        <span>
                          {{ externalRelations.length }} to outside resources
                        </span>
                      </span>
                    </div>
                  </template>

                  <FlowRelationsGraph
                    :relations="{
                      internal: internalRelations,
                      external: externalRelations,
                    }"
                    :resources="resources as unknown as ResourceType[]"
                  />
                </UCard>

                <UCard :ui="{ body: 'p-0 sm:p-0' }">
                  <template #header>
                    <h2 class="font-semibold">All relations</h2>
                  </template>

                  <ul class="divide-y divide-(--ui-border) text-sm">
                    <li
                      v-for="relation in listedInternalRelations"
                      :key="relation.id"
                      class="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 sm:px-6"
                    >
                      <span class="truncate font-medium">
                        {{ resourceTitle(relation.sourceId) }}
                      </span>

                      <UBadge
                        color="primary"
                        variant="subtle"
                        size="sm"
                        trailing-icon="i-lucide-arrow-right"
                        class="justify-self-start sm:justify-self-center"
                      >
                        {{ relationLabel(relation.type) }}
                      </UBadge>

                      <span class="truncate font-medium">
                        {{ resourceTitle(relation.targetId) }}
                      </span>
                    </li>

                    <li
                      v-for="relation in externalRelations"
                      :key="relation.id"
                      class="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 sm:px-6"
                    >
                      <span class="truncate font-medium">
                        {{ resourceTitle(relation.sourceId) }}
                      </span>

                      <UBadge
                        color="neutral"
                        variant="subtle"
                        size="sm"
                        trailing-icon="i-lucide-arrow-up-right"
                        class="justify-self-start sm:justify-self-center"
                      >
                        {{ relationLabel(relation.type) }}
                      </UBadge>

                      <span class="flex min-w-0 items-center gap-2">
                        <UBadge
                          color="neutral"
                          variant="outline"
                          size="sm"
                          class="shrink-0 font-mono uppercase"
                        >
                          {{ relation.targetType }}
                        </UBadge>

                        <ULink
                          v-if="
                            resolveIdentifier(
                              relation.targetType,
                              relation.target,
                            )
                          "
                          :to="
                            resolveIdentifier(
                              relation.targetType,
                              relation.target,
                            )
                          "
                          target="_blank"
                          class="truncate font-mono text-xs"
                        >
                          {{ relation.target }}
                        </ULink>

                        <span v-else class="truncate font-mono text-xs">
                          {{ relation.target }}
                        </span>
                      </span>
                    </li>
                  </ul>
                </UCard>
              </div>
            </template>

            <!-- Changelog -->
            <template #changelog>
              <UCard>
                <template #header>
                  <div
                    class="flex flex-wrap items-center justify-between gap-2"
                  >
                    <h2 class="font-semibold">
                      What's new in
                      <span class="font-mono">{{ data.name }}</span>
                    </h2>

                    <span
                      v-if="data.publishedOn"
                      class="text-sm text-(--ui-text-muted)"
                    >
                      {{ $dayjs(data.publishedOn).format("MMMM D, YYYY") }}
                    </span>
                  </div>
                </template>

                <MarkdownRender
                  v-if="data.changelog"
                  :content="data.changelog"
                  size="base"
                />

                <div
                  v-else
                  class="flex flex-col items-center gap-3 py-10 text-center"
                >
                  <UIcon
                    name="i-lucide-history"
                    class="size-8 text-(--ui-text-dimmed)"
                  />

                  <p class="text-sm text-(--ui-text-muted)">
                    No changelog was written for this version.
                  </p>
                </div>
              </UCard>
            </template>

            <!-- Versions -->
            <template #versions>
              <DiscoverVersionSelector
                :selected-version-identifier="data.id"
                :versions="versions"
                :collection-identifier="collectionId || 0"
                @copy="copyToClipboard"
              />
            </template>

            <!-- Cite & share -->
            <template #links>
              <div class="flex flex-col gap-6">
                <UCard>
                  <template #header>
                    <div class="flex items-center justify-between gap-2">
                      <h2 class="flex items-center gap-2 font-semibold">
                        <UIcon name="i-lucide-quote" class="size-4" />
                        Cite this version
                      </h2>

                      <UButton
                        color="neutral"
                        variant="ghost"
                        size="xs"
                        icon="i-lucide-copy"
                        @click="copyToClipboard(citation, 'Citation')"
                      >
                        Copy
                      </UButton>
                    </div>
                  </template>

                  <p
                    class="rounded-md bg-(--ui-bg-elevated) px-4 py-3 text-sm text-(--ui-text-toned)"
                  >
                    {{ citation }}
                  </p>
                </UCard>

                <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <UCard
                    v-for="group in linkGroups"
                    :key="group.title"
                    :ui="{ body: 'p-0 sm:p-0' }"
                  >
                    <template #header>
                      <h2 class="flex items-center gap-2 font-semibold">
                        <UIcon :name="group.icon" class="size-4" />
                        {{ group.title }}
                      </h2>

                      <p class="mt-1 text-sm text-(--ui-text-muted)">
                        {{ group.description }}
                      </p>
                    </template>

                    <ul class="divide-y divide-(--ui-border)">
                      <li
                        v-for="link in group.links"
                        :key="link.label"
                        class="flex items-center gap-3 px-4 py-3 sm:px-6"
                      >
                        <UIcon
                          :name="link.icon"
                          class="size-5 shrink-0 text-(--ui-text-muted)"
                        />

                        <div class="flex min-w-0 flex-1 flex-col">
                          <span
                            class="text-xs font-medium text-(--ui-text-dimmed)"
                          >
                            {{ link.label }}
                          </span>

                          <ULink
                            :to="link.url"
                            target="_blank"
                            class="truncate font-mono text-sm"
                          >
                            {{ link.display }}
                          </ULink>
                        </div>

                        <div class="flex shrink-0 items-center gap-1">
                          <UTooltip text="Copy">
                            <UButton
                              color="neutral"
                              variant="ghost"
                              size="sm"
                              icon="i-lucide-copy"
                              :aria-label="`Copy ${link.label}`"
                              @click="copyToClipboard(link.url, link.label)"
                            />
                          </UTooltip>

                          <UTooltip text="QR code">
                            <UButton
                              color="neutral"
                              variant="ghost"
                              size="sm"
                              icon="i-lucide-qr-code"
                              :aria-label="`Show QR code for ${link.label}`"
                              @click="
                                showQRCode(
                                  link.url,
                                  `${group.title} ${link.label}`,
                                )
                              "
                            />
                          </UTooltip>
                        </div>
                      </li>
                    </ul>
                  </UCard>
                </div>
              </div>

              <UModal
                v-model:open="qrOpen"
                :title="qrTitle"
                :description="qrTarget"
                :ui="{ description: 'font-mono break-all' }"
              >
                <template #body>
                  <div class="flex justify-center">
                    <img
                      :src="qrcode"
                      :alt="`QR code for ${qrTarget}`"
                      class="size-64 rounded-lg bg-white p-2"
                    />
                  </div>
                </template>

                <template #footer>
                  <div class="flex w-full justify-end">
                    <UButton
                      color="neutral"
                      variant="outline"
                      icon="i-lucide-download"
                      @click="downloadQRCode"
                    >
                      Download PNG
                    </UButton>
                  </div>
                </template>
              </UModal>
            </template>

            <!-- Impact -->
            <template #impact>
              <DiscoverImpactCloud />
            </template>
          </UTabs>
        </template>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
