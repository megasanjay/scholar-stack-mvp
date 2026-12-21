<script setup lang="ts">
definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "columns",
});

useSeoMeta({ title: "Publish" });

const { collectionid } = useRoute().params as {
  collectionid: string;
};

const toast = useToast();
const { $dayjs } = useNuxtApp();

/* -------------------------------------------------------------------------- */
/*                                    Data                                    */
/* -------------------------------------------------------------------------- */

const {
  data: collection,
  error: collectionError,
  refresh: refreshCollection,
} = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
);

if (collectionError.value) {
  console.log(collectionError.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your collection",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

const version = computed(() => collection.value?.version ?? null);

// Only an unpublished draft version can be published
if (collection.value && (!version.value || version.value.published)) {
  await navigateTo(`/collections/${collectionid}`);
}

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const canPublish = computed(
  () =>
    !collectionPermissionGetLoading.value &&
    collectionPermissionAbility.value.includes("publish"),
);

/* -------------------------------------------------------------------------- */
/*                                 Validation                                 */
/* -------------------------------------------------------------------------- */

interface ValidationIssue {
  code?: string;
  message: string;
  path: PropertyKey[];
}

interface ValidationError {
  id?: number | string;
  title?: string | null;
  message?: string;
  issues?: ValidationIssue[];
}

const {
  data: validationResults,
  error: validationError,
  status: validationStatus,
  refresh: refreshValidation,
} = await useFetch<{
  errors: ValidationError[];
  nextVersion: string;
  provenance: VersionProvenance | null;
  valid: boolean;
}>(`/api/collections/${collectionid}/validate`, {
  lazy: true,
  server: false,
});

const validationPending = computed(() =>
  ["idle", "pending"].includes(validationStatus.value),
);

const isValid = computed(
  () => !validationPending.value && !!validationResults.value?.valid,
);

const FIELD_LABELS: Record<string, string> = {
  description: "Description",
  identifier: "Identifier",
  identifierType: "Identifier type",
  resourceType: "Resource type",
  title: "Title",
};

const describeIssue = (issue: ValidationIssue) => {
  const field = issue.path[0]?.toString() ?? "";
  const label = FIELD_LABELS[field] ?? field;

  if (!label) return issue.message;

  // min(1) on a string means the field was left empty
  return issue.code === "too_small"
    ? `${label} is required`
    : `${label}: ${issue.message}`;
};

/** Validation errors grouped by the resource they belong to */
const issueGroups = computed(() => {
  const groups = new Map<
    string,
    { id?: number | string; title: string; messages: string[] }
  >();

  for (const error of validationResults.value?.errors ?? []) {
    const key = String(error.id ?? error.title ?? "unknown");

    const group = groups.get(key) ?? {
      id: error.id,
      title: error.title || "Untitled resource",
      messages: [],
    };

    const messages = error.issues?.length
      ? error.issues.map(describeIssue)
      : [error.message || "Unknown issue"];

    for (const message of messages) {
      if (!group.messages.includes(message)) group.messages.push(message);
    }

    groups.set(key, group);
  }

  return [...groups.values()];
});

const issueCount = computed(() =>
  issueGroups.value.reduce((total, group) => total + group.messages.length, 0),
);

/* -------------------------------------------------------------------------- */
/*                               Release summary                              */
/* -------------------------------------------------------------------------- */

// Comes from the server so it matches the name publishing will assign
const nextVersion = computed(() => validationResults.value?.nextVersion ?? "");

const CHANGE_META = {
  create: {
    icon: "i-lucide-circle-plus",
    iconClass: "text-(--ui-success)",
    label: "Added",
  },
  update: {
    icon: "i-lucide-circle-dot",
    iconClass: "text-(--ui-warning)",
    label: "Updated",
  },
  delete: {
    icon: "i-lucide-circle-minus",
    iconClass: "text-(--ui-error)",
    label: "Removed",
  },
} as const;

type ChangeAction = keyof typeof CHANGE_META;

const changeCounts = computed(() => {
  const counts: Record<ChangeAction, number> = {
    create: 0,
    update: 0,
    delete: 0,
  };

  for (const resource of collection.value?.resources ?? []) {
    if (resource.action && resource.action in counts) {
      counts[resource.action as ChangeAction]++;
    }
  }

  return counts;
});

const resourceCount = computed(
  () =>
    (collection.value?.resources ?? []).filter(
      (resource) => resource.action !== "delete",
    ).length,
);

const changedDetails = computed(() =>
  (collection.value?.changedDetails ?? []).map((field) => ({
    field,
    label: collectionDetailLabel(field, collection.value?.type),
  })),
);

const releaseBadge = computed(() => {
  if (!collection.value?.hasPublishedVersion) {
    return { color: "primary" as const, label: "First release" };
  }

  if (collection.value.hasUnpublishedChanges) {
    return { color: "warning" as const, label: "Unpublished changes" };
  }

  return { color: "neutral" as const, label: "No changes" };
});

const hasChangelog = computed(() => !!version.value?.changelog?.trim());

// Older drafts were seeded with sample text. If it's still there the
// changelog hasn't been written, and the draft can't be published
const isChangelogUnchanged = computed(
  () => hasChangelog.value && isMockChangelog(version.value?.changelog ?? ""),
);

const hasWrittenChangelog = computed(() =>
  isChangelogWritten(version.value?.changelog),
);

// The collection has autogenerate on and nobody wrote a changelog, so the
// server sent the one publishing will use
const isChangelogGenerated = computed(
  () => !!version.value?.changelogGenerated,
);

/** Which changelog is on screen, and so which one will be published */
const changelogSource = computed(() => {
  if (isChangelogGenerated.value) {
    return {
      color: "info" as const,
      icon: "i-lucide-wand-sparkles",
      label: "Autogenerated",
    };
  }

  if (hasWrittenChangelog.value) {
    return {
      color: "success" as const,
      icon: "i-lucide-file-pen-line",
      label: "User edited",
    };
  }

  return null;
});

const canAutogenerate = computed(
  () =>
    canPublish.value &&
    !!collection.value &&
    hasDetectedChanges(collection.value),
);

const autogenerateLoading = ref(false);

/** Write and save a changelog from the detected changes, without leaving */
const autogenerateChangelog = async () => {
  if (!collection.value || autogenerateLoading.value) return;

  autogenerateLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/version/changelog`, {
      body: { changelog: generateChangelog(collection.value) },
      method: "PUT",
    });

    await refreshCollection();

    toast.add({
      title: "Changelog generated",
      color: "success",
      description: "Check it over before you publish. You can still edit it.",
      icon: "i-lucide-circle-check",
    });
  } catch (error) {
    console.log(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't generate your changelog",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    autogenerateLoading.value = false;
  }
};

/* -------------------------------------------------------------------------- */
/*                                   Publish                                  */
/* -------------------------------------------------------------------------- */

const publishBlockedReason = computed(() => {
  if (!canPublish.value) {
    return "Only publishers can publish. Ask one of them to publish it or to give you publish access.";
  }

  if (validationPending.value) return "Running pre-publish checks…";

  if (!isValid.value) return "Resolve the issues below before publishing.";

  if (!hasWrittenChangelog.value) {
    return "Write or autogenerate a changelog before publishing.";
  }

  return "";
});

const showPublishModal = ref(false);
const publishLoading = ref(false);

const publishCollection = async () => {
  publishLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/publish`, {
      method: "POST",
    });

    toast.add({
      title: "Collection published",
      color: "success",
      description: "Your collection has been published",
      icon: "i-lucide-circle-check",
    });

    // A full page load clears the stores so the overview fetches fresh data
    window.location.href = `/collections/${collectionid}`;
  } catch (error) {
    console.log(error);

    publishLoading.value = false;

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't publish your collection",
      icon: "i-lucide-circle-alert",
    });
  }
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Publish"
        description="Review this draft and release it as a new public version. Once published, a version can't be changed, but you can always publish a newer one."
      >
        <template #links>
          <UTooltip
            :disabled="!publishBlockedReason"
            :text="publishBlockedReason"
          >
            <UButton
              size="lg"
              color="primary"
              icon="i-lucide-rocket"
              :loading="publishLoading"
              :disabled="!!publishBlockedReason"
              @click="showPublishModal = true"
            >
              Publish version
            </UButton>
          </UTooltip>
        </template>
      </UPageHeader>

      <UPageBody>
        <UAlert
          v-if="!collectionPermissionGetLoading && !canPublish"
          color="neutral"
          variant="subtle"
          icon="i-lucide-lock"
          title="View only"
          description="You need admin access to this collection to publish it. You can still review the checks and changelog."
          class="mb-6"
        />

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div class="flex flex-col gap-6 lg:col-span-2">
            <!-- Pre-publish checks -->
            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <h2 class="font-semibold">Pre-publish checks</h2>

                    <UBadge
                      v-if="validationPending"
                      color="neutral"
                      variant="subtle"
                      size="sm"
                    >
                      Checking
                    </UBadge>

                    <UBadge
                      v-else-if="validationError"
                      color="error"
                      variant="subtle"
                      size="sm"
                    >
                      Failed to run
                    </UBadge>

                    <UBadge
                      v-else-if="isValid"
                      color="success"
                      variant="subtle"
                      size="sm"
                    >
                      Passed
                    </UBadge>

                    <UBadge
                      v-else
                      color="error"
                      variant="subtle"
                      size="sm"
                      class="tabular-nums"
                    >
                      {{ issueCount }}
                      {{ issueCount === 1 ? "issue" : "issues" }}
                    </UBadge>
                  </div>

                  <UButton
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    icon="i-lucide-refresh-cw"
                    :loading="validationPending"
                    @click="refreshValidation()"
                  >
                    Re-run
                  </UButton>
                </div>
              </template>

              <!-- Loading -->
              <div
                v-if="validationPending"
                class="flex flex-col divide-y divide-(--ui-border)"
              >
                <div
                  v-for="n in 3"
                  :key="n"
                  class="flex items-center gap-3 px-4 py-4 sm:px-6"
                >
                  <USkeleton class="size-8 rounded-lg" />

                  <div class="flex flex-1 flex-col gap-2">
                    <USkeleton class="h-3.5 w-1/3" />

                    <USkeleton class="h-3 w-2/3" />
                  </div>
                </div>
              </div>

              <!-- The check itself failed -->
              <div
                v-else-if="validationError"
                class="flex flex-col items-center gap-3 px-4 py-10 text-center"
              >
                <div
                  class="flex size-10 items-center justify-center rounded-full bg-(--ui-error)/10"
                >
                  <UIcon
                    name="i-lucide-circle-alert"
                    class="size-5 text-(--ui-error)"
                  />
                </div>

                <div>
                  <p class="font-medium">We couldn't run the checks</p>

                  <p class="text-sm text-(--ui-text-muted)">
                    Try again in a moment.
                  </p>
                </div>
              </div>

              <!-- All good -->
              <div
                v-else-if="isValid"
                class="flex items-center gap-4 px-4 py-6 sm:px-6"
              >
                <div
                  class="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--ui-success)/10"
                >
                  <UIcon
                    name="i-lucide-circle-check"
                    class="size-5 text-(--ui-success)"
                  />
                </div>

                <div>
                  <p class="font-medium">Everything looks good</p>

                  <p class="text-sm text-(--ui-text-muted)">
                    All resources have the required details and relations are
                    valid.
                    {{
                      hasWrittenChangelog
                        ? "This draft is ready to publish."
                        : "Add a changelog to publish this draft."
                    }}
                  </p>
                </div>
              </div>

              <!-- Issues -->
              <template v-else>
                <div
                  class="flex items-start gap-3 border-b border-(--ui-border) bg-(--ui-error)/5 px-4 py-3 text-sm sm:px-6"
                >
                  <UIcon
                    name="i-lucide-circle-alert"
                    class="mt-0.5 size-4 shrink-0 text-(--ui-error)"
                  />

                  <p>
                    {{ issueGroups.length }}
                    {{
                      issueGroups.length === 1
                        ? "resource needs"
                        : "resources need"
                    }}
                    attention before this version can be published.
                  </p>
                </div>

                <ul class="divide-y divide-(--ui-border)">
                  <li
                    v-for="(group, index) in issueGroups"
                    :key="index"
                    class="flex items-start gap-3 px-4 py-4 sm:px-6"
                  >
                    <div
                      class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-(--ui-error)/10"
                    >
                      <UIcon
                        name="i-lucide-file-warning"
                        class="size-4 text-(--ui-error)"
                      />
                    </div>

                    <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span class="truncate text-sm font-medium">
                        {{ group.title }}
                      </span>

                      <ul class="flex flex-col gap-1">
                        <li
                          v-for="message in group.messages"
                          :key="message"
                          class="flex items-start gap-2 text-sm text-(--ui-text-muted)"
                        >
                          <span
                            class="mt-2 size-1 shrink-0 rounded-full bg-(--ui-text-dimmed)"
                          />
                          {{ message }}
                        </li>
                      </ul>
                    </div>

                    <UButton
                      v-if="group.id !== undefined"
                      :to="`/collections/${collectionid}/resources/${group.id}`"
                      color="neutral"
                      variant="outline"
                      size="sm"
                      trailing-icon="i-lucide-arrow-right"
                      class="shrink-0"
                    >
                      Fix
                    </UButton>
                  </li>
                </ul>
              </template>
            </UCard>

            <!-- Changelog -->
            <UCard>
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <h2 class="font-semibold">Changelog</h2>

                    <UBadge
                      v-if="changelogSource"
                      :color="changelogSource.color"
                      :icon="changelogSource.icon"
                      variant="subtle"
                      size="sm"
                    >
                      {{ changelogSource.label }}
                    </UBadge>
                  </div>

                  <UButton
                    :to="`/collections/${collectionid}/changelog`"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    icon="i-lucide-pencil"
                  >
                    {{ hasChangelog ? "Edit" : "Write" }}
                  </UButton>
                </div>
              </template>

              <UAlert
                v-if="isChangelogGenerated"
                color="info"
                variant="subtle"
                icon="i-lucide-wand-sparkles"
                title="Generated from this draft's changes"
                description="It stays up to date as the draft changes, and is published with the version. Edit it to use your own wording instead."
                class="mb-4"
              />

              <UAlert
                v-else-if="isChangelogUnchanged"
                color="warning"
                variant="subtle"
                icon="i-lucide-triangle-alert"
                title="The changelog is still sample text"
                description="Replace it with what changed in this version before you publish."
                :actions="
                  canAutogenerate
                    ? [
                        {
                          label: 'Autogenerate from changes',
                          icon: 'i-lucide-wand-sparkles',
                          color: 'warning',
                          variant: 'solid',
                          loading: autogenerateLoading,
                          onClick: autogenerateChangelog,
                        },
                      ]
                    : undefined
                "
                class="mb-4"
              />

              <ChangelogUserEditedAlert
                v-else-if="hasWrittenChangelog"
                :auto-changelog="collection?.autoChangelog"
                class="mb-4"
              />

              <MarkdownRender
                v-if="hasChangelog"
                :content="version?.changelog ?? ''"
                class="prose-sm! sm:prose-base!"
              />

              <UEmpty
                v-else
                icon="i-lucide-file-pen-line"
                title="No changelog yet"
                description="You need a changelog to publish. It tells people what changed, and is shown alongside the version on the public catalog page."
                variant="naked"
                :actions="[
                  ...(canAutogenerate
                    ? [
                        {
                          icon: 'i-lucide-wand-sparkles',
                          label: 'Autogenerate',
                          loading: autogenerateLoading,
                          onClick: autogenerateChangelog,
                        },
                      ]
                    : []),
                  {
                    icon: 'i-lucide-pencil',
                    label: 'Write changelog',
                    color: 'neutral',
                    variant: 'outline',
                    to: `/collections/${collectionid}/changelog`,
                  },
                ]"
              />
            </UCard>
          </div>

          <!-- Sidebar -->
          <div class="flex flex-col gap-6">
            <UCard>
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-semibold">Release summary</h2>

                  <UBadge
                    :color="releaseBadge.color"
                    variant="subtle"
                    size="sm"
                  >
                    {{ releaseBadge.label }}
                  </UBadge>
                </div>
              </template>

              <dl class="flex flex-col gap-2.5 text-sm">
                <div class="flex justify-between gap-4">
                  <dt class="shrink-0 text-(--ui-text-muted)">Collection</dt>

                  <dd class="min-w-0 text-right font-medium wrap-break-word">
                    {{ collection?.title || "Untitled collection" }}
                  </dd>
                </div>

                <div class="flex items-center justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Will be released as</dt>

                  <dd>
                    <UBadge
                      v-if="nextVersion"
                      color="primary"
                      variant="subtle"
                      size="sm"
                      class="font-mono"
                    >
                      {{ nextVersion }}
                    </UBadge>

                    <USkeleton v-else-if="validationPending" class="h-5 w-20" />

                    <span v-else class="text-(--ui-text-dimmed)">
                      Unknown
                    </span>
                  </dd>
                </div>

                <div class="flex justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Resources</dt>

                  <dd class="font-medium">{{ resourceCount }}</dd>
                </div>

                <div v-if="version?.created" class="flex justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Draft started</dt>

                  <dd>{{ $dayjs(version.created).format("MMM D, YYYY") }}</dd>
                </div>
              </dl>

              <div
                class="mt-4 grid grid-cols-3 divide-x divide-(--ui-border) rounded-lg border border-(--ui-border)"
              >
                <div
                  v-for="(count, action) in changeCounts"
                  :key="action"
                  class="flex flex-col items-center gap-0.5 px-2 py-2.5"
                >
                  <span
                    class="flex items-center gap-1 text-lg font-semibold tabular-nums"
                  >
                    <UIcon
                      :name="CHANGE_META[action].icon"
                      class="size-4"
                      :class="CHANGE_META[action].iconClass"
                    />
                    {{ count }}
                  </span>

                  <span class="text-xs text-(--ui-text-muted)">
                    {{ CHANGE_META[action].label }}
                  </span>
                </div>
              </div>

              <!-- Collection details changed since the last release -->
              <div
                v-if="collection?.hasPublishedVersion"
                class="mt-4 flex flex-col gap-2 text-sm"
              >
                <h3 class="text-(--ui-text-muted)">Collection details</h3>

                <ul v-if="changedDetails.length" class="flex flex-wrap gap-1.5">
                  <li v-for="detail in changedDetails" :key="detail.field">
                    <UBadge
                      color="warning"
                      variant="subtle"
                      size="sm"
                      :icon="CHANGE_META.update.icon"
                    >
                      {{ detail.label }}
                    </UBadge>
                  </li>
                </ul>

                <p v-else class="text-(--ui-text-dimmed)">
                  No changes since the last release
                </p>
              </div>
            </UCard>

            <UCard>
              <template #header>
                <h2 class="font-semibold">Checklist</h2>
              </template>

              <ul class="flex flex-col gap-3 text-sm">
                <li class="flex items-start gap-2.5">
                  <UIcon
                    v-if="validationPending"
                    name="i-lucide-loader-circle"
                    class="mt-0.5 size-4 shrink-0 animate-spin text-(--ui-text-dimmed)"
                  />

                  <UIcon
                    v-else
                    :name="
                      isValid ? 'i-lucide-circle-check' : 'i-lucide-circle-x'
                    "
                    class="mt-0.5 size-4 shrink-0"
                    :class="
                      isValid ? 'text-(--ui-success)' : 'text-(--ui-error)'
                    "
                  />

                  <span>
                    Pre-publish checks pass
                    <span class="block text-xs text-(--ui-text-dimmed)">
                      Required
                    </span>
                  </span>
                </li>

                <li class="flex items-start gap-2.5">
                  <UIcon
                    :name="
                      canPublish ? 'i-lucide-circle-check' : 'i-lucide-circle-x'
                    "
                    class="mt-0.5 size-4 shrink-0"
                    :class="
                      canPublish ? 'text-(--ui-success)' : 'text-(--ui-error)'
                    "
                  />

                  <span>
                    You can publish this collection
                    <span class="block text-xs text-(--ui-text-dimmed)">
                      Required · admins only
                    </span>
                  </span>
                </li>

                <li class="flex items-start gap-2.5">
                  <UIcon
                    :name="
                      hasWrittenChangelog
                        ? 'i-lucide-circle-check'
                        : 'i-lucide-circle-x'
                    "
                    class="mt-0.5 size-4 shrink-0"
                    :class="
                      hasWrittenChangelog
                        ? 'text-(--ui-success)'
                        : 'text-(--ui-error)'
                    "
                  />

                  <span>
                    {{
                      isChangelogGenerated
                        ? "Changelog generated"
                        : "Changelog written"
                    }}
                    <span class="block text-xs text-(--ui-text-dimmed)">
                      {{
                        isChangelogUnchanged
                          ? "Required · still sample text"
                          : "Required"
                      }}
                    </span>
                  </span>
                </li>
              </ul>
            </UCard>

            <UCard v-if="validationResults?.provenance">
              <template #header>
                <h2 class="font-semibold">Provenance</h2>
              </template>

              <ProvenanceSummary :provenance="validationResults.provenance" />

              <p class="mt-4 text-xs text-(--ui-text-muted)">
                Kept with this version as a permanent record, including your
                name, even if you delete your account. It isn't shown publicly.
              </p>
            </UCard>

            <UCard>
              <template #header>
                <h2 class="font-semibold">When you publish</h2>
              </template>

              <ul class="flex flex-col gap-3 text-sm text-(--ui-text-muted)">
                <li class="flex items-start gap-2.5">
                  <UIcon name="i-lucide-globe" class="mt-0.5 size-4 shrink-0" />
                  This version becomes publicly visible on the catalog.
                </li>

                <li class="flex items-start gap-2.5">
                  <UIcon name="i-lucide-lock" class="mt-0.5 size-4 shrink-0" />
                  Its resources, relations and changelog are locked.
                </li>

                <li class="flex items-start gap-2.5">
                  <UIcon
                    name="i-lucide-git-branch-plus"
                    class="mt-0.5 size-4 shrink-0"
                  />
                  A new draft is started so you can keep working on the next
                  version.
                </li>
              </ul>
            </UCard>
          </div>
        </div>
      </UPageBody>
    </UPage>

    <!-- Publish confirmation -->
    <UModal
      v-model:open="showPublishModal"
      title="Publish this version?"
      :dismissible="!publishLoading"
    >
      <template #body>
        <p class="text-sm text-(--ui-text-muted)">
          <span class="font-medium text-(--ui-text)">
            {{ collection?.title || "This collection" }}
          </span>
          will be published as version
          <span class="font-mono font-medium text-(--ui-text)">
            {{ nextVersion }}
          </span>
          and made available to the public. This can't be undone: you can
          publish newer versions later, but this one will always stay available.
        </p>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :disabled="publishLoading"
            @click="showPublishModal = false"
          >
            Cancel
          </UButton>

          <UButton
            color="primary"
            icon="i-lucide-rocket"
            :loading="publishLoading"
            @click="publishCollection"
          >
            Publish version
          </UButton>
        </div>
      </template>
    </UModal>
  </UContainer>
</template>
