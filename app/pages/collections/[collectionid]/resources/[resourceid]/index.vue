<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import type { FormSubmitEvent, FormError } from "#ui/types";
import { useClipboard } from "@vueuse/core";
import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";
import RESOURCE_SUBTYPE_JSON from "@/assets/json/resource-sub-type.json";
import { displayDateDifference, displayLongDate } from "~/utils/displayDates";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "columns",
});

const toast = useToast();
const route = useRoute();

const createNewVersionForm = useTemplateRef("createNewVersionForm");
const removeResourceModalIsOpen = ref(false);
const removeResourceLoadingIndicator = ref(false);
const newResourceVersionModalIsOpen = ref(false);
const newResourceVersionLoadingIndicator = ref(false);

const { collectionid, resourceid } = route.params as {
  collectionid: string;
  resourceid: string;
};

const basePath = `/collections/${collectionid}`;

const { data: resource, error } = await useFetch(
  `/api/collections/${collectionid}/resources/${resourceid}`,
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your resource",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo(`${basePath}/resources`);
}

if (resource.value && "action" in resource.value) {
  // If the resource is marked for deletion, redirect the user
  // to the collection page
  if (resource.value.action === "delete") {
    toast.add({
      title: "Resource marked for deletion",
      color: "error",
      description:
        "Restore it from the resources list before you can view or edit it",
      icon: "i-lucide-circle-alert",
    });

    await navigateTo(`${basePath}/resources`);
  }
}

useSeoMeta({
  title: () =>
    resource.value?.title ? `${resource.value.title} · Resource` : "Resource",
});

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const disableEditing = computed(() => {
  return (
    collectionPermissionGetLoading.value ||
    !collectionPermissionAbility.value.includes("edit")
  );
});

/* -------------------------------------------------------------------------- */
/*                              Display helpers                               */
/* -------------------------------------------------------------------------- */

const UNKNOWN_TYPE = {
  icon: "mdi:file-question",
  label: "Unknown",
  value: "unknown",
};

const selectResourceType = (type?: string | null) =>
  RESOURCE_TYPE_JSON.find((i) => i.value === type) ?? UNKNOWN_TYPE;

const resourceType = computed(() =>
  selectResourceType(resource.value?.resourceType),
);

const resourceSubType = computed(() =>
  RESOURCE_SUBTYPE_JSON.find(
    (i) => i.value === resource.value?.resourceSubType,
  ),
);

const identifierType = computed(() =>
  getIdentifierTypeLabel(resource.value?.identifierType),
);

const identifierTypeDeprecated = computed(() =>
  isIdentifierTypeDeprecated(resource.value?.identifierType),
);

const buildIdentifierUrl = (type?: string | null, identifier?: string) => {
  if (!type || !identifier || isHijackedIdentifierType(type)) {
    return undefined;
  }

  return type === "url"
    ? safeHttpUrl(identifier)
    : `https://identifiers.org/${type}/${identifier}`;
};

const identifierUrl = computed(() =>
  buildIdentifierUrl(
    resource.value?.identifierType,
    resource.value?.identifier,
  ),
);

const status = computed(() => {
  switch (resource.value?.action) {
    case "create":
      return { color: "success" as const, label: "New" };
    case "update":
      return { color: "info" as const, label: "Updated" };
    default:
      return null;
  }
});

const missingFields = computed(() => {
  const missing: string[] = [];

  if (!resource.value?.title) {
    missing.push("title");
  }

  if (!resource.value?.description) {
    missing.push("description");
  }

  return missing;
});

const relationLabel = (type: string, direction: "outgoing" | "incoming") => {
  const relationType = RELATION_TYPE_JSON.find((r) => r.value === type);

  if (!relationType) {
    return type;
  }

  // For incoming relations, show the mirrored type so the sentence reads
  // from this resource's point of view (A Cites B -> B Is Cited By A).
  if (direction === "incoming") {
    return (
      RELATION_TYPE_JSON.find((r) => r.value === relationType.mirror)?.label ??
      relationType.label
    );
  }

  return relationType.label;
};

const relations = computed(() => {
  const internal = (resource.value?.relations.internal ?? []).map((r) => ({
    id: r.id,
    icon: selectResourceType(r.resource.resourceType).icon,
    label: relationLabel(r.type, r.direction),
    title: r.resource.title || "Untitled resource",
    to:
      r.resource.action === "delete"
        ? undefined
        : `${basePath}/resources/${r.resource.id}`,
    external: false,
    deprecatedType: false,
    subtitle: selectResourceType(r.resource.resourceType).label,
  }));

  const external = (resource.value?.relations.external ?? []).map((r) => ({
    id: r.id,
    icon: r.resourceType
      ? selectResourceType(r.resourceType).icon
      : "i-lucide-globe",
    label: relationLabel(r.type, "outgoing"),
    title: r.target,
    to: buildIdentifierUrl(r.targetType, r.target),
    external: true,
    deprecatedType: isIdentifierTypeDeprecated(r.targetType),
    subtitle: [
      getIdentifierTypeLabel(r.targetType),
      r.resourceType ? selectResourceType(r.resourceType).label : null,
    ]
      .filter(Boolean)
      .join(" · "),
  }));

  return [...internal, ...external].sort((a, b) =>
    a.label.localeCompare(b.label),
  );
});

const lineage = computed(() => resource.value?.lineage);

const hasLineage = computed(
  () =>
    !!lineage.value?.previousVersion || !!lineage.value?.nextVersions.length,
);

const { copied, copy } = useClipboard({ copiedDuring: 1500 });
const lastCopied = ref("");

const copyValue = (key: string, value?: string | null) => {
  if (!value) {
    return;
  }

  copy(value);
  lastCopied.value = key;
};

const isCopied = (key: string) => copied.value && lastCopied.value === key;

const technicalIds = computed(() => [
  { key: "id", label: "Internal ID", value: resource.value?.id },
  {
    key: "canonical",
    label: "Canonical ID",
    value: resource.value?.canonicalId,
  },
  { key: "lineage", label: "Lineage ID", value: resource.value?.lineageId },
]);

const moreActions = computed<DropdownMenuItem[][]>(() => [
  // Resources carried over from a published version can get a new version
  ...(resource.value?.action === "clone" || resource.value?.action === "update"
    ? [
        [
          {
            icon: "material-symbols:conversion-path",
            label: "Create new version",
            onSelect: openNewVersionModal,
          },
        ],
      ]
    : []),
  [
    {
      color: "error" as const,
      icon: "i-lucide-trash-2",
      label: "Delete resource",
      onSelect: () => (removeResourceModalIsOpen.value = true),
    },
  ],
]);

/* -------------------------------------------------------------------------- */
/*                                  Actions                                   */
/* -------------------------------------------------------------------------- */

const removeResource = async () => {
  removeResourceLoadingIndicator.value = true;

  await $fetch(`/api/collections/${collectionid}/resources/${resourceid}`, {
    method: "DELETE",
  })
    .then((_response) => {
      removeResourceModalIsOpen.value = false;

      toast.add({
        title: "Resource deleted!",
        color: "success",
        description: "Your resource has been deleted",
        icon: "i-lucide-circle-check",
      });

      navigateTo(`${basePath}/resources`);
    })
    .catch((error) => {
      console.log(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't delete your resource",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      removeResourceLoadingIndicator.value = false;
    });
};

// Relations the server copies to the new version: outgoing ones that are not
// marked for deletion. Incoming relations stay on this version.
const clonableRelationCount = computed(() => {
  const internal = (resource.value?.relations.internal ?? []).filter(
    (r) => r.direction === "outgoing",
  ).length;

  return internal + (resource.value?.relations.external.length ?? 0);
});

// Relations other resources in the collection point to this one with. They
// stay with this version, since they were made about it.
const incomingRelationCount = computed(
  () =>
    (resource.value?.relations.internal ?? []).filter(
      (r) => r.direction === "incoming",
    ).length,
);

type NewVersionMode = "replace" | "keep";

const newVersionModeItems = [
  {
    description:
      "Remove the current version from this collection version. It stays in earlier published versions and is linked as the previous version.",
    label: "Replace the current version",
    value: "replace",
  },
  {
    description:
      "Both versions are listed in the collection, for example when work depends on each one separately.",
    label: "Keep both in the collection",
    value: "keep",
  },
];

const newVersionDefaults = () => ({
  cloneRelations: clonableRelationCount.value > 0,
  mode: "replace" as NewVersionMode,
  ...mockIdentifier(),
  versionLabel: mockVersionLabel(),
});

const state = reactive(newVersionDefaults());

// Start from a clean form each time the modal opens
const openNewVersionModal = () => {
  Object.assign(state, newVersionDefaults());
  resetTypeChosen();
  newResourceVersionModalIsOpen.value = true;
};

const newIdentifierPreviewUrl = computed(() => {
  if (!state.identifierType || !state.identifier) {
    return undefined;
  }

  if (validateIdentifier(state.identifierType, savedIdentifier.value)) {
    return undefined;
  }

  return buildIdentifierUrl(state.identifierType, savedIdentifier.value);
});

// Show where the link lands; the href still goes through identifiers.org
const newIdentifierDisplayUrl = computed(() =>
  newIdentifierPreviewUrl.value
    ? (getProviderUrl(state.identifierType, savedIdentifier.value) ??
      newIdentifierPreviewUrl.value)
    : undefined,
);

const validateForm = (): FormError[] => {
  const errors = [];

  const identifier = savedIdentifier.value;
  const versionLabel = state.versionLabel.trim();

  if (!identifier) {
    errors.push({ name: "identifier", message: "Identifier is required" });
  }

  if (!state.identifierType) {
    errors.push({
      name: "identifierType",
      message: "Identifier type is required",
    });
  }

  if (state.identifierType && identifier) {
    const identifierError = validateIdentifier(
      state.identifierType,
      identifier,
    );

    if (identifierError) {
      errors.push({ name: "identifier", message: identifierError });
    } else if (
      state.identifierType === resource.value?.identifierType &&
      identifier === resource.value?.identifier
    ) {
      errors.push({
        name: "identifier",
        message: "A new version needs a different identifier",
      });
    }
  }

  if (!versionLabel) {
    errors.push({
      name: "versionLabel",
      message: "Version label is required",
    });
  } else if (versionLabel === resource.value?.versionLabel) {
    errors.push({
      name: "versionLabel",
      message: "A new version needs a different version label",
    });
  }

  return errors;
};

const {
  fixedIdentifier,
  onIdentifierChange,
  onIdentifierInput,
  onIdentifierTypeChosen,
  resetTypeChosen,
  savedIdentifier,
} = useIdentifierInput(state, () => {
  createNewVersionForm.value?.validate({
    name: ["identifier", "identifierType"],
    silent: true,
  });
});

async function onSubmit(event: FormSubmitEvent<typeof state>) {
  const body = {
    cloneRelations:
      clonableRelationCount.value > 0 && event.data.cloneRelations,
    identifier: savedIdentifier.value,
    identifierType: event.data.identifierType,
    replaceCurrent: event.data.mode === "replace",
    versionLabel: event.data.versionLabel.trim(),
  };

  newResourceVersionLoadingIndicator.value = true;

  await $fetch(
    `/api/collections/${collectionid}/resources/${resourceid}/new-version`,
    { body: JSON.stringify(body), method: "POST" },
  )
    .then((response) => {
      newResourceVersionModalIsOpen.value = false;

      toast.add({
        title: "Success",
        color: "success",
        description: body.replaceCurrent
          ? "The new version replaces the current one in this collection"
          : "A new version of your resource has been created",
        icon: "i-lucide-circle-check",
      });

      navigateTo(`${basePath}/resources/${response.resourceId}`);
    })
    .catch((error) => {
      console.log(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description:
          error?.data?.statusMessage ||
          "We couldn't create a new version of your resource",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      newResourceVersionLoadingIndicator.value = false;
    });
}
</script>

<template>
  <UContainer>
    <UPage v-if="resource">
      <div class="pt-8">
        <UButton
          :to="`${basePath}/resources`"
          color="neutral"
          variant="link"
          size="sm"
          icon="i-lucide-arrow-left"
          class="px-0"
        >
          All resources
        </UButton>
      </div>

      <!-- Header -->
      <div
        class="flex flex-col gap-6 border-b border-(--ui-border) pt-4 pb-8 lg:flex-row lg:items-start lg:justify-between"
      >
        <div class="flex min-w-0 items-start gap-4">
          <div
            class="flex size-12 shrink-0 items-center justify-center rounded-xl bg-(--ui-primary)/10"
          >
            <UIcon
              :name="resourceType.icon"
              class="size-6 text-(--ui-primary)"
            />
          </div>

          <div class="flex min-w-0 flex-col gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <h1
                class="text-2xl font-bold text-pretty sm:text-3xl"
                :class="{ 'text-(--ui-text-muted) italic': !resource.title }"
              >
                {{ resource.title || "Untitled resource" }}
              </h1>

              <UBadge
                v-if="resource.versionLabel"
                color="neutral"
                variant="outline"
                icon="i-lucide-tag"
              >
                {{ resource.versionLabel }}
              </UBadge>

              <UBadge v-if="status" :color="status.color" variant="subtle">
                {{ status.label }}
              </UBadge>
            </div>

            <div
              class="flex flex-wrap items-center gap-x-2 text-sm text-(--ui-text-muted) *:not-first:before:mr-2 *:not-first:before:content-['·']"
            >
              <span>
                {{ resourceType.label }}

                <template v-if="resourceSubType">
                  / {{ resourceSubType.label }}
                </template>
              </span>

              <UTooltip :text="displayLongDate(resource.updated)">
                <span>
                  Updated {{ displayDateDifference(resource.updated) }} ago
                </span>
              </UTooltip>
            </div>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <UButton
            v-if="identifierUrl"
            :to="identifierUrl"
            target="_blank"
            color="neutral"
            variant="outline"
            icon="i-lucide-external-link"
          >
            Visit resource
          </UButton>

          <UButton
            color="primary"
            :disabled="disableEditing"
            :to="`${basePath}/resources/${resourceid}/edit`"
            icon="i-lucide-pencil"
          >
            Edit
          </UButton>

          <UDropdownMenu
            :items="moreActions"
            :disabled="disableEditing"
            :content="{ align: 'end' }"
          >
            <UButton
              color="neutral"
              variant="outline"
              icon="i-lucide-ellipsis"
              aria-label="More actions"
              :disabled="disableEditing"
            />
          </UDropdownMenu>
        </div>
      </div>

      <UPageBody>
        <UAlert
          v-if="missingFields.length && !disableEditing"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          title="This resource needs more details"
          :description="`Add a ${missingFields.join(' and ')} so others can understand what this resource is.`"
          :actions="[
            {
              label: 'Add details',
              color: 'warning',
              variant: 'solid',
              to: `${basePath}/resources/${resourceid}/edit`,
            },
          ]"
          class="mb-6"
        />

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <!-- Main column -->
          <div class="flex min-w-0 flex-col gap-6 lg:col-span-2">
            <UCard>
              <template #header>
                <h2 class="font-semibold">Description</h2>
              </template>

              <p
                v-if="resource.description"
                class="leading-relaxed whitespace-pre-line"
              >
                {{ resource.description }}
              </p>

              <p v-else class="text-sm text-(--ui-text-muted) italic">
                No description provided.
              </p>
            </UCard>

            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <h2 class="font-semibold">Relations</h2>

                    <UBadge
                      color="neutral"
                      variant="subtle"
                      size="sm"
                      class="tabular-nums"
                    >
                      {{ relations.length }}
                    </UBadge>
                  </div>

                  <UButton
                    :to="`${basePath}/relations`"
                    color="neutral"
                    variant="link"
                    size="sm"
                    trailing-icon="i-lucide-arrow-right"
                  >
                    Manage relations
                  </UButton>
                </div>
              </template>

              <ul v-if="relations.length" class="divide-y divide-(--ui-border)">
                <li
                  v-for="relation in relations"
                  :key="relation.id"
                  class="flex items-center gap-3 px-4 py-3 sm:px-6"
                >
                  <UBadge
                    color="primary"
                    variant="soft"
                    size="sm"
                    class="w-36 shrink-0 justify-center"
                  >
                    {{ relation.label }}
                  </UBadge>

                  <UIcon
                    :name="relation.icon"
                    class="size-4 shrink-0 text-(--ui-text-muted)"
                  />

                  <div class="flex min-w-0 flex-1 flex-col">
                    <ULink
                      v-if="relation.to"
                      :to="relation.to"
                      :target="relation.external ? '_blank' : undefined"
                      class="truncate text-sm font-medium hover:text-(--ui-primary) hover:underline"
                    >
                      {{ relation.title }}
                    </ULink>

                    <span v-else class="truncate text-sm font-medium">
                      {{ relation.title }}
                    </span>

                    <span class="truncate text-xs text-(--ui-text-dimmed)">
                      {{
                        relation.external ? "External" : "In this collection"
                      }}
                      <template v-if="relation.subtitle">
                        · {{ relation.subtitle }}
                      </template>
                    </span>

                    <UBadge
                      v-if="relation.deprecatedType"
                      color="warning"
                      variant="subtle"
                      size="sm"
                      label="Deprecated identifier type"
                      class="self-start"
                    />
                  </div>

                  <UIcon
                    v-if="relation.external && relation.to"
                    name="i-lucide-external-link"
                    class="size-3.5 shrink-0 text-(--ui-text-dimmed)"
                  />
                </li>
              </ul>

              <div
                v-else
                class="flex flex-col items-center gap-2 px-4 py-10 text-center"
              >
                <UIcon
                  name="i-lucide-git-fork"
                  class="size-7 text-(--ui-text-dimmed)"
                />

                <p class="text-sm font-medium">No relations yet</p>

                <p class="max-w-sm text-sm text-(--ui-text-muted)">
                  Link this resource to papers, datasets or software it cites,
                  supplements or is derived from.
                </p>
              </div>
            </UCard>

            <UCard v-if="hasLineage">
              <template #header>
                <h2 class="font-semibold">Version history</h2>
              </template>

              <ol class="flex flex-col gap-3">
                <li
                  v-for="next in lineage?.nextVersions"
                  :key="next.id"
                  class="flex items-center gap-3 text-sm"
                >
                  <UIcon
                    name="i-lucide-arrow-up-circle"
                    class="size-4 text-(--ui-text-dimmed)"
                  />

                  <span class="text-(--ui-text-muted)">Newer version</span>

                  <span
                    v-if="next.action === 'delete'"
                    class="min-w-0 truncate font-medium text-(--ui-text-muted)"
                  >
                    {{ next.title || "Untitled resource" }}
                  </span>

                  <ULink
                    v-else
                    :to="`${basePath}/resources/${next.id}`"
                    class="min-w-0 truncate font-medium hover:text-(--ui-primary) hover:underline"
                  >
                    {{ next.title || "Untitled resource" }}
                  </ULink>

                  <UBadge
                    v-if="next.versionLabel"
                    color="neutral"
                    variant="outline"
                    size="sm"
                  >
                    {{ next.versionLabel }}
                  </UBadge>

                  <UBadge
                    v-if="next.action === 'delete'"
                    color="error"
                    variant="subtle"
                    size="sm"
                  >
                    Removed
                  </UBadge>
                </li>

                <li class="flex items-center gap-3 text-sm">
                  <UIcon
                    name="i-lucide-circle-dot"
                    class="size-4 text-(--ui-primary)"
                  />

                  <span class="text-(--ui-text-muted)">This version</span>

                  <span class="min-w-0 truncate font-medium">
                    {{ resource.title || "Untitled resource" }}
                  </span>

                  <UBadge
                    v-if="resource.versionLabel"
                    color="primary"
                    variant="subtle"
                    size="sm"
                  >
                    {{ resource.versionLabel }}
                  </UBadge>
                </li>

                <li
                  v-if="lineage?.previousVersion"
                  class="flex items-center gap-3 text-sm"
                >
                  <UIcon
                    name="i-lucide-arrow-down-circle"
                    class="size-4 text-(--ui-text-dimmed)"
                  />

                  <span class="text-(--ui-text-muted)">Previous version</span>

                  <span
                    v-if="lineage.previousVersion.action === 'delete'"
                    class="min-w-0 truncate font-medium text-(--ui-text-muted)"
                  >
                    {{ lineage.previousVersion.title || "Untitled resource" }}
                  </span>

                  <ULink
                    v-else
                    :to="`${basePath}/resources/${lineage.previousVersion.id}`"
                    class="min-w-0 truncate font-medium hover:text-(--ui-primary) hover:underline"
                  >
                    {{ lineage.previousVersion.title || "Untitled resource" }}
                  </ULink>

                  <UBadge
                    v-if="lineage.previousVersion.versionLabel"
                    color="neutral"
                    variant="outline"
                    size="sm"
                  >
                    {{ lineage.previousVersion.versionLabel }}
                  </UBadge>

                  <UBadge
                    v-if="lineage.previousVersion.action === 'delete'"
                    color="error"
                    variant="subtle"
                    size="sm"
                  >
                    Removed
                  </UBadge>
                </li>
              </ol>
            </UCard>
          </div>

          <!-- Sidebar -->
          <div class="flex min-w-0 flex-col gap-6">
            <UCard>
              <template #header>
                <h2 class="font-semibold">Details</h2>
              </template>

              <dl class="flex flex-col gap-4 text-sm">
                <div class="flex flex-col gap-1">
                  <dt class="text-(--ui-text-muted)">
                    Identifier
                    <span class="text-(--ui-text-dimmed)">
                      ({{ identifierType }})
                    </span>

                    <UBadge
                      v-if="identifierTypeDeprecated"
                      color="warning"
                      variant="subtle"
                      size="sm"
                      label="Deprecated"
                      class="ml-1"
                    />
                  </dt>

                  <dd class="flex items-start gap-1">
                    <ULink
                      v-if="identifierUrl"
                      :to="identifierUrl"
                      target="_blank"
                      class="min-w-0 font-mono text-xs break-all hover:text-(--ui-primary) hover:underline"
                    >
                      {{ resource.identifier }}
                    </ULink>

                    <span v-else class="min-w-0 font-mono text-xs break-all">
                      {{ resource.identifier || "-" }}
                    </span>

                    <UTooltip
                      v-if="resource.identifier"
                      :text="isCopied('identifier') ? 'Copied!' : 'Copy'"
                    >
                      <UButton
                        size="xs"
                        color="neutral"
                        variant="ghost"
                        class="-mt-1 shrink-0"
                        :icon="
                          isCopied('identifier')
                            ? 'i-lucide-check'
                            : 'i-lucide-copy'
                        "
                        aria-label="Copy identifier"
                        @click="copyValue('identifier', resource.identifier)"
                      />
                    </UTooltip>
                  </dd>
                </div>

                <div class="flex items-center justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Type</dt>

                  <dd class="flex items-center gap-1.5 font-medium">
                    <UIcon :name="resourceType.icon" class="size-4" />
                    {{ resourceType.label }}
                  </dd>
                </div>

                <div class="flex items-center justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Sub type</dt>

                  <dd
                    v-if="resourceSubType"
                    class="flex items-center gap-1.5 font-medium"
                  >
                    <UIcon :name="resourceSubType.icon" class="size-4" />
                    {{ resourceSubType.label }}
                  </dd>

                  <dd v-else class="font-medium">-</dd>
                </div>

                <div class="flex items-center justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Version</dt>

                  <dd class="font-medium">
                    {{ resource.versionLabel || "-" }}
                  </dd>
                </div>

                <USeparator />

                <div class="flex items-center justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Created</dt>

                  <dd>{{ displayLongDate(resource.created) }}</dd>
                </div>

                <div class="flex items-center justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Last updated</dt>

                  <dd>{{ displayLongDate(resource.updated) }}</dd>
                </div>
              </dl>
            </UCard>

            <UCollapsible :unmount-on-hide="false" class="group/ids">
              <UButton
                color="neutral"
                variant="ghost"
                size="sm"
                icon="i-lucide-fingerprint"
                trailing-icon="i-lucide-chevron-down"
                block
                class="justify-start text-(--ui-text-muted)"
                :ui="{
                  trailingIcon:
                    'ms-auto transition-transform group-data-[state=open]/ids:rotate-180',
                }"
              >
                Technical identifiers
              </UButton>

              <template #content>
                <dl
                  class="mt-2 flex flex-col gap-3 rounded-lg border border-(--ui-border) p-4 text-xs"
                >
                  <div
                    v-for="item in technicalIds"
                    :key="item.key"
                    class="flex flex-col gap-0.5"
                  >
                    <dt class="text-(--ui-text-muted)">{{ item.label }}</dt>

                    <dd class="flex items-center gap-1">
                      <span
                        class="min-w-0 font-mono break-all text-(--ui-text-toned)"
                      >
                        {{ item.value || "-" }}
                      </span>

                      <UButton
                        v-if="item.value"
                        size="xs"
                        color="neutral"
                        variant="ghost"
                        class="shrink-0"
                        :icon="
                          isCopied(item.key)
                            ? 'i-lucide-check'
                            : 'i-lucide-copy'
                        "
                        :aria-label="`Copy ${item.label}`"
                        @click="copyValue(item.key, item.value)"
                      />
                    </dd>
                  </div>
                </dl>
              </template>
            </UCollapsible>
          </div>
        </div>
      </UPageBody>
    </UPage>

    <!-- Delete modal -->
    <UModal
      v-model:open="removeResourceModalIsOpen"
      title="Remove this resource?"
      :dismissible="!removeResourceLoadingIndicator"
    >
      <template #body>
        <p class="text-sm text-(--ui-text-muted)">
          If this resource is new, it will be removed permanently. If it's a
          pre-existing resource, it will be marked for deletion and you will
          need to undelete it before you can view it.
        </p>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :disabled="removeResourceLoadingIndicator"
            @click="removeResourceModalIsOpen = false"
          >
            Cancel
          </UButton>

          <UButton
            color="error"
            :loading="removeResourceLoadingIndicator"
            icon="i-lucide-trash-2"
            @click="removeResource"
          >
            Remove resource
          </UButton>
        </div>
      </template>
    </UModal>

    <!-- New version modal -->
    <UModal
      v-model:open="newResourceVersionModalIsOpen"
      title="Create a new version"
      description="The new version keeps this resource's title, description and type. Give it its own identifier and version label."
      :dismissible="!newResourceVersionLoadingIndicator"
    >
      <template #body>
        <UForm
          ref="createNewVersionForm"
          :state="state"
          :validate="validateForm"
          :disabled="newResourceVersionLoadingIndicator"
          class="flex flex-col gap-5"
          @submit="onSubmit"
        >
          <!-- The version being superseded -->
          <div
            v-if="resource"
            class="flex min-w-0 flex-col gap-1 rounded-md border border-(--ui-border) bg-(--ui-bg-elevated)/50 px-3 py-2 text-sm"
          >
            <div class="flex items-center gap-2">
              <span
                class="text-xs font-medium text-(--ui-text-muted) uppercase"
              >
                Current version
              </span>

              <UBadge
                v-if="resource.versionLabel"
                color="neutral"
                variant="outline"
                size="sm"
                icon="i-lucide-tag"
              >
                {{ resource.versionLabel }}
              </UBadge>
            </div>

            <p class="truncate font-medium">
              {{ resource.title || "Untitled resource" }}
            </p>

            <p class="truncate font-mono text-xs text-(--ui-text-muted)">
              {{ identifierType }} · {{ resource.identifier }}
            </p>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <UFormField
              label="Identifier type"
              name="identifierType"
              required
              class="sm:col-span-1"
            >
              <IdentifierTypeSelect
                v-model="state.identifierType"
                @update:model-value="onIdentifierTypeChosen"
              />
            </UFormField>

            <UFormField
              label="New identifier"
              name="identifier"
              required
              class="sm:col-span-2"
            >
              <UInput
                v-model="state.identifier"
                :placeholder="
                  findIdentifierType(state.identifierType)?.placeholder || ''
                "
                class="w-full font-mono"
                @input="onIdentifierInput"
                @change="onIdentifierChange"
              />

              <template v-if="fixedIdentifier" #help>
                Will be saved as
                <span class="font-mono break-all text-(--ui-text)">{{
                  fixedIdentifier
                }}</span>
              </template>
            </UFormField>
          </div>

          <div
            v-if="newIdentifierPreviewUrl"
            class="-mt-2 flex min-w-0 items-center gap-2 rounded-md bg-(--ui-bg-elevated) px-3 py-2 text-sm"
          >
            <UIcon
              name="i-lucide-link"
              class="size-4 shrink-0 text-(--ui-text-muted)"
            />

            <span class="shrink-0 text-(--ui-text-muted)">Resolves to</span>

            <ULink
              :to="newIdentifierPreviewUrl"
              target="_blank"
              class="truncate font-mono text-(--ui-primary) hover:underline"
            >
              {{ newIdentifierDisplayUrl }}
            </ULink>
          </div>

          <UFormField
            label="Version label"
            name="versionLabel"
            :help="
              resource?.versionLabel
                ? `The current version is ${resource.versionLabel}.`
                : 'Helps people tell this version apart from earlier ones.'
            "
            required
          >
            <UInput
              v-model="state.versionLabel"
              :maxlength="MAX_VERSION_LABEL_LENGTH"
              placeholder="v1.0.0"
              class="w-full"
            />
          </UFormField>

          <UFormField name="cloneRelations">
            <UCheckbox
              v-model="state.cloneRelations"
              :disabled="clonableRelationCount === 0"
              :label="
                clonableRelationCount === 0
                  ? 'No relations to copy'
                  : `Copy ${clonableRelationCount} ${clonableRelationCount === 1 ? 'relation' : 'relations'} to the new version`
              "
              description="Relations from this resource to others are copied to the new version."
            />
          </UFormField>

          <UFormField
            label="Current version"
            name="mode"
            :ui="{ container: 'flex flex-col gap-3' }"
          >
            <URadioGroup
              v-model="state.mode"
              :items="newVersionModeItems"
              variant="card"
              size="sm"
            />

            <UAlert
              v-if="state.mode === 'replace' && incomingRelationCount > 0"
              color="warning"
              variant="subtle"
              icon="i-lucide-triangle-alert"
              :description="`${incomingRelationCount} ${incomingRelationCount === 1 ? 'resource points' : 'resources point'} to the current version. Those relations stay with it, since they were made about that version.`"
            />
          </UFormField>
        </UForm>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :disabled="newResourceVersionLoadingIndicator"
            @click="newResourceVersionModalIsOpen = false"
          >
            Cancel
          </UButton>

          <UButton
            color="primary"
            :loading="newResourceVersionLoadingIndicator"
            icon="material-symbols:conversion-path"
            @click="createNewVersionForm?.submit()"
          >
            Create new version
          </UButton>
        </div>
      </template>
    </UModal>
  </UContainer>
</template>
