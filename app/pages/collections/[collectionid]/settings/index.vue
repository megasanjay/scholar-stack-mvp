<script setup lang="ts">
import { z } from "zod";
import { useClipboard } from "@vueuse/core";
import type { FormSubmitEvent } from "#ui/types";

import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";

const toast = useToast();

const { collectionid } = useRoute().params as { collectionid: string };

const DESCRIPTION_MAX = 350;

const COLLECTION_TYPE_DESCRIPTIONS: Record<string, string> = {
  organization: "Outputs from a lab, group or institution",
  other: "Anything that doesn't fit the other types",
  person: "One researcher's work across projects",
  project: "Data, code and papers from a single study",
};

const collectionTypeOptions = COLLECTION_TYPE_JSON;

const { data: collection, error } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  { key: `collection-${collectionid}` },
);

if (error.value) {
  console.error(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your collection details",
    icon: "material-symbols:error",
  });

  await navigateTo("/dashboard");
}

const {
  collectionPermission,
  collectionPermissionGetLoading,
  workspacePermission,
} = await useCollectionPermission(collectionid);

const isAdmin = computed(() => collectionPermission.value === "admin");

const canManageWorkspace = computed(
  () =>
    workspacePermission.value === "owner" ||
    workspacePermission.value === "admin",
);

const isWorkspaceOwner = computed(() => workspacePermission.value === "owner");

const hasUnpublishedChanges = computed(
  () => !!collection.value?.hasUnpublishedChanges,
);

const hasPublishedVersion = computed(
  () => !!collection.value?.hasPublishedVersion,
);

const statusBadge = computed(() => {
  if (!hasPublishedVersion.value) {
    return { color: "neutral" as const, label: "Not published" };
  }

  if (hasUnpublishedChanges.value) {
    return { color: "warning" as const, label: "Unpublished changes" };
  }

  return { color: "success" as const, label: "Published" };
});

const typeMeta = computed(() =>
  collectionTypeOptions.find(
    (option) => option.value === collection.value?.type,
  ),
);

/**
 * Details form
 */
const schema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z
    .string()
    .trim()
    .max(
      DESCRIPTION_MAX,
      `Description must be ${DESCRIPTION_MAX} characters or fewer`,
    ),
  type: z.string().min(1, "Select a collection type"),
});

type Schema = z.output<typeof schema>;

const state = reactive<Schema>({
  title: collection.value?.title ?? "",
  description: collection.value?.description ?? "",
  type: collection.value?.type ?? "",
});

const isDirty = computed(
  () =>
    state.title.trim() !== (collection.value?.title ?? "") ||
    state.description.trim() !== (collection.value?.description ?? "") ||
    state.type !== (collection.value?.type ?? ""),
);

const resetForm = () => {
  state.title = collection.value?.title ?? "";
  state.description = collection.value?.description ?? "";
  state.type = collection.value?.type ?? "";
};

const saveLoading = ref(false);

const updateCollectionDetails = async (event: FormSubmitEvent<Schema>) => {
  saveLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}`, {
      body: {
        title: event.data.title,
        description: event.data.description,
        type: event.data.type,
      },
      method: "PUT",
    });

    // The header and sub menu fetch the collection under their own keys
    await refreshNuxtData();
    resetForm();

    toast.add({
      title: "Collection updated",
      color: "success",
      description: "Your changes have been saved to the draft version.",
      icon: "material-symbols:check-circle-outline",
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't update your collection details",
      icon: "material-symbols:error",
    });
  } finally {
    saveLoading.value = false;
  }
};

/**
 * Collection info
 */
const { copy: copyCollectionId, copied: collectionIdCopied } = useClipboard();
const { copy: copyVersionId, copied: versionIdCopied } = useClipboard();

/**
 * Reset draft
 */
const resetModalOpen = ref(false);
const resetLoading = ref(false);

const resetDraftVersion = async () => {
  resetLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/version`, {
      method: "DELETE",
    });

    await refreshNuxtData();
    resetForm();

    resetModalOpen.value = false;

    toast.add({
      title: "Draft reset",
      color: "success",
      description: hasPublishedVersion.value
        ? "The draft now matches the last published version."
        : "The draft has been cleared.",
      icon: "material-symbols:check-circle-outline",
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't reset the draft version",
      icon: "material-symbols:error",
    });
  } finally {
    resetLoading.value = false;
  }
};

/**
 * Move collection
 */
const { data: workspaces } = await useFetch("/api/workspaces", {});

// Only workspaces the user can manage collections in can receive the collection
const moveTargetOptions = computed(() =>
  (workspaces.value || [])
    .filter(
      (workspace) =>
        workspace.id !== collection.value?.workspaceId &&
        workspace.role !== "member",
    )
    .map((workspace) => ({
      label: workspace.title,
      value: workspace.id,
      icon:
        workspace.type === "personal" ? "i-lucide-user" : "i-lucide-building",
    })),
);

const moveModalOpen = ref(false);
const moveLoading = ref(false);
const moveTargetWorkspaceId = ref<string | undefined>(undefined);

const moveTargetTitle = computed(
  () =>
    moveTargetOptions.value.find(
      (option) => option.value === moveTargetWorkspaceId.value,
    )?.label || "",
);

watch(moveModalOpen, (open) => {
  if (!open) moveTargetWorkspaceId.value = undefined;
});

const moveCollection = async () => {
  if (!moveTargetWorkspaceId.value) {
    return;
  }

  moveLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/move`, {
      body: { workspaceId: moveTargetWorkspaceId.value },
      method: "POST",
    });

    toast.add({
      title: "Collection moved",
      color: "success",
      description: `This collection now lives in ${moveTargetTitle.value}`,
      icon: "material-symbols:check-circle-outline",
    });

    moveModalOpen.value = false;

    // The URL stays the same, so reload to pick up the new workspace
    window.location.reload();
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't move your collection",
      icon: "material-symbols:error",
    });
  } finally {
    moveLoading.value = false;
  }
};

/**
 * Hide collection
 */
const hideModalOpen = ref(false);
const hideLoading = ref(false);

const hideCollection = async () => {
  hideLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/hide`, {
      method: "PUT",
    });

    toast.add({
      title: "Collection hidden",
      color: "success",
      description:
        "You can bring it back from the workspace's hidden collections settings.",
      icon: "material-symbols:check-circle-outline",
    });

    await navigateTo(`/workspaces/${collection.value?.workspaceId}`);
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't hide your collection",
      icon: "material-symbols:error",
    });
  } finally {
    hideLoading.value = false;
  }
};

/**
 * Delete collection
 */
const deleteModalOpen = ref(false);
const deleteLoading = ref(false);
const deleteConfirmText = ref("");

const deleteConfirmed = computed(
  () =>
    !!collection.value?.title &&
    deleteConfirmText.value.trim() === collection.value.title,
);

watch(deleteModalOpen, (open) => {
  if (!open) deleteConfirmText.value = "";
});

const deleteCollection = async () => {
  deleteLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}`, {
      method: "DELETE",
    });

    toast.add({
      title: "Collection deleted",
      color: "success",
      description: "Your collection has been permanently deleted.",
      icon: "material-symbols:check-circle-outline",
    });

    await navigateTo(`/workspaces/${collection.value?.workspaceId}`);
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't delete your collection",
      icon: "material-symbols:error",
    });
  } finally {
    deleteLoading.value = false;
  }
};
</script>

<template>
  <div class="flex flex-col gap-8">
    <UAlert
      v-if="!collectionPermissionGetLoading && !isAdmin"
      color="neutral"
      variant="subtle"
      icon="i-lucide-lock"
      title="View only"
      description="Only collection administrators can change these settings."
    />

    <!-- Summary -->
    <section
      class="flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex min-w-0 items-center gap-3">
        <UAvatar
          size="xl"
          class="shrink-0 rounded-[25%] bg-transparent"
          :src="
            withCacheBuster(collection?.imageUrl, collection?.updated) ||
            entityAvatarUrl(collection?.id)
          "
          alt="Collection thumbnail"
        />

        <div class="flex min-w-0 flex-col gap-1">
          <div class="flex items-center gap-2">
            <span class="truncate font-semibold">
              {{ state.title.trim() || "Untitled collection" }}
            </span>

            <UBadge
              :color="statusBadge.color"
              variant="subtle"
              size="sm"
              class="shrink-0"
            >
              {{ statusBadge.label }}
            </UBadge>
          </div>

          <div
            class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-(--ui-text-muted)"
          >
            <span v-if="typeMeta" class="flex items-center gap-1.5">
              <UIcon :name="typeMeta.icon" class="size-4" />
              {{ typeMeta.label }}
            </span>

            <span class="flex items-center gap-1.5">
              <UIcon name="i-lucide-file-stack" class="size-4" />
              {{ collection?.resources.length ?? 0 }}
              {{
                collection?.resources.length === 1 ? "resource" : "resources"
              }}
            </span>

            <span class="flex items-center gap-1.5 capitalize">
              <UIcon name="i-lucide-shield" class="size-4" />
              {{ collectionPermission || "-" }}
            </span>

            <span class="flex items-center gap-1.5">
              <UIcon name="i-lucide-clock" class="size-4" />
              Updated {{ $dayjs(collection?.updated).fromNow() }}
            </span>
          </div>
        </div>
      </div>

      <div class="flex shrink-0 flex-col gap-1.5 self-start sm:items-end">
        <UTooltip text="Collection ID">
          <UButton
            color="neutral"
            variant="soft"
            size="xs"
            icon="i-lucide-library"
            :trailing-icon="
              collectionIdCopied ? 'i-lucide-check' : 'i-lucide-copy'
            "
            class="font-mono"
            :aria-label="collectionIdCopied ? 'Copied' : 'Copy collection ID'"
            @click="copyCollectionId(collectionid)"
          >
            {{ collectionid }}
          </UButton>
        </UTooltip>

        <UTooltip v-if="collection?.version" text="Draft version ID">
          <UButton
            color="neutral"
            variant="soft"
            size="xs"
            icon="i-lucide-git-commit-horizontal"
            :trailing-icon="
              versionIdCopied ? 'i-lucide-check' : 'i-lucide-copy'
            "
            class="font-mono"
            :aria-label="versionIdCopied ? 'Copied' : 'Copy version ID'"
            @click="copyVersionId(String(collection.version.id))"
          >
            {{ collection.version.id }}
          </UButton>
        </UTooltip>
      </div>
    </section>

    <!-- Details -->
    <UForm
      :schema="schema"
      :state="state"
      :disabled="!isAdmin"
      class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
      @submit="updateCollectionDetails"
    >
      <div class="flex flex-col gap-1 px-6 pt-5">
        <h2 class="text-lg font-semibold">Collection details</h2>

        <p class="text-sm text-(--ui-text-muted)">
          These are shown on the public catalog page. Title and description
          changes are saved to the draft and go live with the next published
          version.
        </p>
      </div>

      <div class="flex flex-col gap-5 p-6">
        <UFormField label="Title" name="title" required>
          <UInput
            v-model="state.title"
            placeholder="e.g. Retinal imaging dataset"
            class="w-full"
            size="lg"
          />
        </UFormField>

        <UFormField
          label="Description"
          name="description"
          :hint="`${state.description.length}/${DESCRIPTION_MAX}`"
          help="A short summary of what this collection contains."
        >
          <UTextarea
            v-model="state.description"
            placeholder="What is this collection about?"
            :maxlength="DESCRIPTION_MAX"
            :rows="4"
            autoresize
            class="w-full"
            size="lg"
          />
        </UFormField>

        <UFormField
          label="Type"
          name="type"
          required
          :help="COLLECTION_TYPE_DESCRIPTIONS[state.type]"
        >
          <URadioGroup
            v-model="state.type"
            :items="collectionTypeOptions"
            variant="card"
            indicator="hidden"
            size="sm"
            :ui="{
              fieldset: 'grid grid-cols-2 gap-2 sm:grid-cols-4',
              item: 'justify-center px-2 py-2.5',
              icon: 'size-5 text-muted',
            }"
          />
        </UFormField>
      </div>

      <div
        class="flex items-center justify-between gap-3 border-t border-(--ui-border) bg-(--ui-bg-muted) px-6 py-3"
      >
        <span
          class="flex items-center gap-1.5 text-sm"
          :class="isDirty ? 'text-(--ui-warning)' : 'text-(--ui-text-dimmed)'"
        >
          <UIcon
            :name="isDirty ? 'i-lucide-circle-dot' : 'i-lucide-check'"
            class="size-4"
          />
          {{ isDirty ? "Unsaved changes" : "All changes saved" }}
        </span>

        <div class="flex items-center gap-2">
          <UButton
            v-if="isDirty"
            color="neutral"
            variant="ghost"
            :disabled="saveLoading"
            @click="resetForm"
          >
            Discard
          </UButton>

          <UButton
            type="submit"
            color="primary"
            icon="i-lucide-save"
            :loading="saveLoading"
            :disabled="!isAdmin || !isDirty"
          >
            Save changes
          </UButton>
        </div>
      </div>
    </UForm>

    <!-- Danger zone -->
    <section class="flex flex-col gap-3">
      <h2 class="text-lg font-semibold text-(--ui-error)">Danger zone</h2>

      <div
        class="divide-y divide-(--ui-error)/20 overflow-hidden rounded-xl border border-(--ui-error)/30 bg-(--ui-bg)"
      >
        <!-- Reset draft -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Reset draft</span>

            <p class="text-sm text-(--ui-text-muted)">
              <template v-if="!hasUnpublishedChanges">
                There is nothing to reset. The draft matches the last published
                version.
              </template>

              <template v-else-if="hasPublishedVersion">
                Discard every unpublished change and start again from the last
                published version.
              </template>

              <template v-else>
                Discard every resource, relation and change in this draft. The
                collection has never been published, so it will start empty.
              </template>
            </p>
          </div>

          <UModal
            v-model:open="resetModalOpen"
            title="Reset draft"
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="warning"
              variant="soft"
              icon="i-lucide-rotate-ccw"
              class="shrink-0"
              :disabled="!isAdmin || !hasUnpublishedChanges"
            >
              Reset draft
            </UButton>

            <template #body>
              <UAlert
                color="warning"
                variant="subtle"
                icon="i-lucide-triangle-alert"
                title="This action cannot be undone"
                :description="
                  hasPublishedVersion
                    ? 'All unpublished changes to resources, relations and details will be lost.'
                    : 'All resources, relations and details in this draft will be lost.'
                "
              />
            </template>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="resetModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="warning"
                icon="i-lucide-rotate-ccw"
                :loading="resetLoading"
                @click="resetDraftVersion"
              >
                Reset draft
              </UButton>
            </template>
          </UModal>
        </div>

        <!-- Move -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Move to another workspace</span>

            <p class="text-sm text-(--ui-text-muted)">
              <template v-if="!canManageWorkspace">
                Only workspace owners and administrators can move collections.
              </template>

              <template v-else-if="moveTargetOptions.length === 0">
                You aren't an owner or administrator of any other workspace.
              </template>

              <template v-else>
                Access follows the new workspace. Anyone who isn't a member
                there will lose access.
              </template>
            </p>
          </div>

          <UModal
            v-model:open="moveModalOpen"
            title="Move collection"
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="warning"
              variant="soft"
              icon="i-lucide-folder-input"
              class="shrink-0"
              :disabled="!canManageWorkspace || moveTargetOptions.length === 0"
            >
              Move collection
            </UButton>

            <template #body>
              <div class="flex flex-col gap-4">
                <UFormField label="Destination workspace" name="workspace">
                  <USelect
                    v-model="moveTargetWorkspaceId"
                    :items="moveTargetOptions"
                    placeholder="Select a workspace"
                    class="w-full"
                  />
                </UFormField>

                <UAlert
                  v-if="moveTargetWorkspaceId"
                  color="warning"
                  variant="subtle"
                  icon="i-lucide-triangle-alert"
                  :title="`People outside ${moveTargetTitle} will lose access`"
                  description="Links, DOIs and published versions stay the same."
                />
              </div>
            </template>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="moveModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="warning"
                icon="i-lucide-folder-input"
                :loading="moveLoading"
                :disabled="!moveTargetWorkspaceId"
                @click="moveCollection"
              >
                Move collection
              </UButton>
            </template>
          </UModal>
        </div>

        <!-- Hide -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Hide this collection</span>

            <p class="text-sm text-(--ui-text-muted)">
              Remove it from your workspace list. Only you stop seeing it, and
              you can unhide it from the workspace settings at any time.
            </p>
          </div>

          <UModal
            v-model:open="hideModalOpen"
            title="Hide collection"
            description="It will disappear from your workspace list. Other members are not affected."
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="error"
              variant="soft"
              icon="i-lucide-eye-off"
              class="shrink-0"
            >
              Hide collection
            </UButton>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="hideModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="error"
                icon="i-lucide-eye-off"
                :loading="hideLoading"
                @click="hideCollection"
              >
                Hide collection
              </UButton>
            </template>
          </UModal>
        </div>

        <!-- Delete -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Delete this collection</span>

            <p class="text-sm text-(--ui-text-muted)">
              <template v-if="hasPublishedVersion">
                Published collections can't be deleted because their DOIs must
                keep resolving. Hide it instead.
              </template>

              <template v-else-if="!isWorkspaceOwner">
                Only the workspace owner can delete collections.
              </template>

              <template v-else>
                Permanently remove this collection and everything in it.
              </template>
            </p>
          </div>

          <UModal
            v-model:open="deleteModalOpen"
            title="Delete collection"
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="error"
              variant="soft"
              icon="i-lucide-trash-2"
              class="shrink-0"
              :disabled="hasPublishedVersion || !isWorkspaceOwner"
            >
              Delete collection
            </UButton>

            <template #body>
              <div class="flex flex-col gap-4">
                <UAlert
                  color="error"
                  variant="subtle"
                  icon="i-lucide-triangle-alert"
                  title="This action cannot be undone"
                  description="The collection, its resources and relations will be permanently deleted."
                />

                <UFormField
                  :label="`Type “${collection?.title}” to confirm`"
                  name="confirm"
                >
                  <UInput
                    v-model="deleteConfirmText"
                    :placeholder="collection?.title"
                    autocomplete="off"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </template>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="deleteModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="error"
                icon="i-lucide-trash-2"
                :loading="deleteLoading"
                :disabled="!deleteConfirmed"
                @click="deleteCollection"
              >
                Delete collection
              </UButton>
            </template>
          </UModal>
        </div>
      </div>
    </section>
  </div>
</template>
