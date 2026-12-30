<script setup lang="ts">
definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "columns",
});

useSeoMeta({ title: "Add several links" });

// How many links are looked up at the same time
const PARALLEL_LOOKUPS = 5;

interface LinkRow extends PastedLink {
  key: string;
  title: string;
  description: string;
  loading: boolean;
  /** Nothing was found, so the person has to give it a title */
  notFound: boolean;
  resourceSubType: string | undefined;
  resourceType: string;
}

const toast = useToast();

const { collectionid } = useRoute().params as { collectionid: string };

const resourcesPath = `/collections/${collectionid}/resources`;

const { data: collection, error } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  {},
);

if (error.value) {
  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your collection",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const hasDraft = computed(
  () => !!collection.value?.version && !collection.value.version.published,
);

const canAdd = computed(
  () =>
    hasDraft.value &&
    !collectionPermissionGetLoading.value &&
    collectionPermissionAbility.value.includes("edit"),
);

const text = ref("");
const rows = ref<LinkRow[]>([]);
const saving = ref(false);

const parsed = computed(() => parseLinkLines(text.value));

const existingKeys = computed(
  () =>
    new Set(
      (collection.value?.resources ?? []).map(
        ({ identifier, identifierType }) =>
          linkKey({
            identifier: identifier ?? "",
            identifierType: identifierType ?? "",
          }),
      ),
    ),
);

const newLinks = computed(() =>
  parsed.value.links.filter((link) => !existingKeys.value.has(linkKey(link))),
);

const existingCount = computed(
  () => parsed.value.links.length - newLinks.value.length,
);

const tooMany = computed(() => newLinks.value.length > MAX_BULK_RESOURCES);

const loadingCount = computed(
  () => rows.value.filter(({ loading }) => loading).length,
);

const untitledCount = computed(
  () => rows.value.filter(({ title }) => !title.trim()).length,
);

const lookUp = async (row: LinkRow) => {
  try {
    const preview = await $fetch("/api/utils/link-preview", {
      body: {
        identifier: row.identifier,
        identifierType: row.identifierType,
      },
      method: "POST",
    });

    // Keep anything typed while waiting
    row.title ||= preview.title;
    row.description ||= preview.description;
    row.notFound = !preview.title;

    if (preview.resourceType && row.resourceType === "Other") {
      row.resourceType = preview.resourceType;
    }
  } catch (err) {
    console.error(err);
    row.notFound = true;
  } finally {
    row.loading = false;
  }
};

const review = async () => {
  rows.value = newLinks.value.map((link) => {
    const suggested = getSuggestedResourceType(link.identifierType);

    return {
      ...link,
      key: linkKey(link),
      title: "",
      description: "",
      loading: true,
      notFound: false,
      resourceSubType: suggested?.resourceSubType,
      resourceType: suggested?.resourceType ?? "Other",
    };
  });

  // Each worker takes the next link until none are left
  const queue = [...rows.value];

  await Promise.all(
    Array.from({ length: PARALLEL_LOOKUPS }, async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        await lookUp(row);
      }
    }),
  );
};

const removeRow = (key: string) => {
  rows.value = rows.value.filter((row) => row.key !== key);
};

const save = async () => {
  saving.value = true;

  try {
    const { count } = await $fetch(
      `/api/collections/${collectionid}/resource-bulk`,
      {
        body: {
          resources: rows.value.map((row) => ({
            title: row.title.trim(),
            description: row.description.trim(),
            identifier: row.identifier,
            identifierType: row.identifierType,
            resourceSubType: row.resourceSubType,
            resourceType: row.resourceType,
          })),
        },
        method: "POST",
      },
    );

    toast.add({
      title: count === 1 ? "1 resource added" : `${count} resources added`,
      color: "success",
      icon: "i-lucide-circle-check",
    });

    await navigateTo(resourcesPath);
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Nothing was added",
      color: "error",
      description: conflictMessage(err) ?? "We couldn't add these links",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <UContainer>
    <UPage>
      <div class="pt-8">
        <UButton
          :to="resourcesPath"
          color="neutral"
          variant="link"
          size="sm"
          icon="i-lucide-arrow-left"
          class="px-0"
        >
          All resources
        </UButton>
      </div>

      <div class="flex flex-col gap-1 border-b border-(--ui-border) pt-4 pb-8">
        <h1 class="text-2xl font-bold text-pretty sm:text-3xl">
          Add several links
        </h1>

        <p class="text-sm text-(--ui-text-muted)">
          Paste a list and we'll fill in the titles and descriptions we can
          find.
        </p>
      </div>

      <UPageBody>
        <UAlert
          v-if="!collectionPermissionGetLoading && !canAdd"
          color="neutral"
          variant="subtle"
          icon="i-lucide-lock"
          title="Read-only"
          :description="
            hasDraft
              ? 'You don\'t have permission to add resources to this collection.'
              : 'This version is published. Create a new draft to add resources.'
          "
        />

        <!-- Step 1: paste -->
        <div v-else-if="rows.length === 0" class="flex flex-col gap-4">
          <UFormField
            label="Links"
            help="Web addresses, DOIs, arXiv links and ORCID links all work. Text around a link is ignored."
          >
            <UTextarea
              v-model="text"
              :rows="10"
              :maxrows="24"
              autoresize
              size="lg"
              placeholder="https://example.com/an-article
10.1038/nbt1156
https://arxiv.org/abs/1706.03762"
              class="w-full font-mono"
            />
          </UFormField>

          <div
            class="flex flex-col gap-1 text-sm text-(--ui-text-muted)"
            aria-live="polite"
          >
            <p v-if="existingCount">
              {{ existingCount }} already in this collection, so skipped.
            </p>

            <p v-if="tooMany" class="text-(--ui-error)">
              That's {{ newLinks.length }} links. Add up to
              {{ MAX_BULK_RESOURCES }} at a time.
            </p>

            <template v-if="parsed.unreadable.length">
              <p>No link found in:</p>

              <ul class="list-disc ps-5">
                <li
                  v-for="(line, index) in parsed.unreadable.slice(0, 5)"
                  :key="index"
                  class="truncate"
                >
                  {{ line }}
                </li>
              </ul>

              <p v-if="parsed.unreadable.length > 5">
                and {{ parsed.unreadable.length - 5 }} more lines
              </p>
            </template>
          </div>

          <UButton
            class="self-start"
            icon="i-lucide-list-checks"
            :disabled="newLinks.length === 0 || tooMany"
            @click="review"
          >
            {{
              newLinks.length === 1
                ? "Review 1 link"
                : `Review ${newLinks.length} links`
            }}
          </UButton>
        </div>

        <!-- Step 2: review -->
        <div v-else class="flex flex-col gap-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-(--ui-text-muted)" aria-live="polite">
              <template v-if="loadingCount">
                Looking up {{ loadingCount }} of {{ rows.length }}…
              </template>

              <template v-else-if="untitledCount">
                {{ untitledCount }} still
                {{ untitledCount === 1 ? "needs" : "need" }} a title.
              </template>

              <template v-else>Check the details, then add them.</template>
            </p>

            <div class="flex items-center gap-2">
              <UButton
                color="neutral"
                variant="outline"
                :disabled="saving"
                @click="rows = []"
              >
                Back to the list
              </UButton>

              <UButton
                icon="i-lucide-plus"
                :loading="saving"
                :disabled="loadingCount > 0 || untitledCount > 0"
                @click="save"
              >
                {{
                  rows.length === 1
                    ? "Add 1 resource"
                    : `Add ${rows.length} resources`
                }}
              </UButton>
            </div>
          </div>

          <ul class="flex flex-col gap-4">
            <li
              v-for="row in rows"
              :key="row.key"
              class="flex flex-col gap-3 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-4"
            >
              <div class="flex items-center gap-2">
                <UBadge color="neutral" variant="subtle" size="sm">
                  {{ getIdentifierTypeLabel(row.identifierType) }}
                </UBadge>

                <ULink
                  :to="identifierLink(row.identifierType, row.identifier)"
                  target="_blank"
                  class="min-w-0 flex-1 truncate font-mono text-xs"
                >
                  {{ row.identifier }}
                </ULink>

                <UIcon
                  v-if="row.loading"
                  name="i-lucide-loader-circle"
                  class="size-4 shrink-0 animate-spin text-(--ui-text-muted)"
                />

                <UButton
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  icon="i-lucide-x"
                  :disabled="saving"
                  :aria-label="`Remove ${row.title || row.identifier}`"
                  @click="removeRow(row.key)"
                />
              </div>

              <div class="grid gap-3 sm:grid-cols-3">
                <UFormField
                  label="Title"
                  required
                  class="sm:col-span-2"
                  :help="
                    row.notFound && !row.title.trim()
                      ? 'We couldn\'t read this one. Give it a title.'
                      : undefined
                  "
                >
                  <UInput
                    v-model="row.title"
                    :maxlength="MAX_RESOURCE_TITLE_LENGTH"
                    :placeholder="row.loading ? 'Looking it up…' : ''"
                    class="w-full"
                  />
                </UFormField>

                <UFormField label="Type">
                  <ResourceTypePicker
                    v-model:type="row.resourceType"
                    v-model:sub-type="row.resourceSubType"
                  />
                </UFormField>
              </div>

              <UFormField label="Description">
                <UTextarea
                  v-model="row.description"
                  :maxlength="MAX_RESOURCE_DESCRIPTION_LENGTH"
                  :rows="2"
                  :maxrows="6"
                  autoresize
                  class="w-full"
                />
              </UFormField>
            </li>
          </ul>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
