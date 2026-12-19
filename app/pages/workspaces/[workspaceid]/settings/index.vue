<script setup lang="ts">
import { z } from "zod";
import { useClipboard } from "@vueuse/core";
import type { FormSubmitEvent } from "#ui/types";

import { useWorkspaceStore } from "@/stores/workspace";

definePageMeta({ skeleton: "form" });

const toast = useToast();
const workspaceStore = useWorkspaceStore();

const { workspaceid } = useRoute().params as { workspaceid: string };

const TITLE_MAX = MAX_WORKSPACE_TITLE_LENGTH;
const DESCRIPTION_MAX = MAX_WORKSPACE_DESCRIPTION_LENGTH;

const {
  data: workspace,
  error,
  refresh: refreshWorkspace,
} = await useFetch(`/api/workspaces/${workspaceid}`, {
  key: `workspace-${workspaceid}`,
});

const { data: permission } = await useFetch(
  `/api/workspaces/${workspaceid}/permissions`,
);

if (error.value) {
  console.error(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your workspace details",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

const isOwner = computed(() => permission.value?.permission === "owner");
const isPersonal = computed(() => workspace.value?.type === "personal");

/**
 * Details form
 */
const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(TITLE_MAX, `Name must be ${TITLE_MAX} characters or fewer`),
  description: z
    .string()
    .trim()
    .max(
      DESCRIPTION_MAX,
      `Description must be ${DESCRIPTION_MAX} characters or fewer`,
    ),
});

type Schema = z.output<typeof schema>;

const state = reactive<Schema>({
  title: workspace.value?.title ?? "",
  description: workspace.value?.description ?? "",
});

const isDirty = computed(
  () =>
    state.title.trim() !== (workspace.value?.title ?? "") ||
    state.description.trim() !== (workspace.value?.description ?? ""),
);

const resetForm = () => {
  state.title = workspace.value?.title ?? "";
  state.description = workspace.value?.description ?? "";
};

const saveLoading = ref(false);

const updateWorkspaceDetails = async (event: FormSubmitEvent<Schema>) => {
  saveLoading.value = true;

  try {
    await $fetch(`/api/workspaces/${workspaceid}`, {
      body: {
        title: event.data.title,
        description: event.data.description,
      },
      method: "PUT",
    });

    await refreshWorkspace();
    resetForm();

    // Keep the header's workspace switcher in sync without a full reload
    const cached = workspaceStore.workspaces.find((w) => w.id === workspaceid);

    if (cached) {
      cached.title = event.data.title;
      cached.description = event.data.description;
      workspaceStore.sortWorkspaces();
    }

    toast.add({
      title: "Workspace updated",
      color: "success",
      description: "Your changes have been saved.",
      icon: "i-lucide-circle-check",
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't update your workspace details",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saveLoading.value = false;
  }
};

/**
 * Workspace image
 */
const imageChanged = async (imageUrl: string) => {
  const cached = workspaceStore.workspaces.find((w) => w.id === workspaceid);

  if (cached) cached.imageUrl = imageUrl;

  await refreshWorkspace();
};

/**
 * Workspace info
 */
const { copy, copied } = useClipboard();

const collectionCount = computed(
  () =>
    (workspace.value?.collections.length ?? 0) +
    (workspace.value?.hiddenCollectionsCount ?? 0),
);

/**
 * Import collection
 */
const importFile = ref<File | null | undefined>(null);
const importLoading = ref(false);

const importCollection = async () => {
  const file = importFile.value;

  if (!file) return;

  if (file.type !== "application/json" && !file.name.endsWith(".json")) {
    toast.add({
      title: "Invalid file type",
      color: "error",
      description: "Please select a collection export (.json) file",
      icon: "i-lucide-circle-alert",
    });

    return;
  }

  importLoading.value = true;

  try {
    let importData: Record<string, unknown>;

    try {
      importData = JSON.parse(await file.text()) as Record<string, unknown>;
    } catch {
      toast.add({
        title: "Invalid JSON file",
        color: "error",
        description: "The file does not contain valid JSON",
        icon: "i-lucide-circle-alert",
      });

      return;
    }

    if (importData?.format !== COLLECTION_EXPORT_FORMAT) {
      toast.add({
        title: "Not a collection export",
        color: "error",
        description:
          "Only JSON files from a collection's Download metadata menu can be imported",
        icon: "i-lucide-circle-alert",
      });

      return;
    }

    const response = await $fetch<{
      collectionId: number;
      statusCode: number;
      message: string;
    }>(`/api/workspaces/${workspaceid}/collection-import`, {
      method: "POST",
      body: importData,
    });

    toast.add({
      title: "Collection imported",
      color: "success",
      description: "Taking you to your new collection…",
      icon: "i-lucide-circle-check",
    });

    importFile.value = null;

    await navigateTo(`/collections/${response.collectionId}`);
  } catch (err: unknown) {
    console.error(err);

    const errorMessage =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
      (err as { message?: string })?.message ||
      "We couldn't import your collection";

    toast.add({
      title: "Import failed",
      color: "error",
      description: errorMessage,
      icon: "i-lucide-circle-alert",
    });
  } finally {
    importLoading.value = false;
  }
};

/**
 * Delete workspace
 */
const deleteModalOpen = ref(false);
const deleteConfirmText = ref("");

const deleteConfirmed = computed(
  () =>
    !!workspace.value?.title &&
    deleteConfirmText.value.trim() === workspace.value.title,
);

watch(deleteModalOpen, (open) => {
  if (!open) deleteConfirmText.value = "";
});

const deleteWorkspace = () => {
  toast.add({
    title: "Not implemented",
    color: "error",
    description: "Deleting workspaces isn't available yet",
    icon: "i-lucide-circle-alert",
  });

  deleteModalOpen.value = false;
};
</script>

<template>
  <div class="flex flex-col gap-8">
    <UAlert
      v-if="!isOwner"
      color="neutral"
      variant="subtle"
      icon="i-lucide-lock"
      title="View only"
      description="Only workspace owners can change these settings."
    />

    <!-- Summary -->
    <section
      class="flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex min-w-0 items-center gap-3">
        <UAvatar
          size="xl"
          class="shrink-0 rounded-[25%] bg-transparent"
          :src="entityAvatarUrl(workspace?.id, workspace?.imageUrl)"
        />

        <div class="flex min-w-0 flex-col gap-1">
          <div class="flex items-center gap-2">
            <span class="truncate font-semibold">
              {{ state.title.trim() || "Untitled workspace" }}
            </span>

            <UBadge
              :color="isPersonal ? 'warning' : 'neutral'"
              variant="subtle"
              size="sm"
              class="shrink-0"
            >
              {{ isPersonal ? "Personal" : "Organization" }}
            </UBadge>
          </div>

          <div
            class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-(--ui-text-muted)"
          >
            <span class="flex items-center gap-1.5">
              <UIcon name="i-lucide-library" class="size-4" />
              {{ collectionCount }}
              {{ collectionCount === 1 ? "collection" : "collections" }}
            </span>

            <span class="flex items-center gap-1.5 capitalize">
              <UIcon name="i-lucide-shield" class="size-4" />
              {{ permission?.permission ?? "-" }}
            </span>

            <ULink
              v-if="workspace?.slug"
              :to="`/org/${workspace.slug}`"
              target="_blank"
              class="flex items-center gap-1.5 font-mono"
            >
              <UIcon name="i-lucide-globe" class="size-4" />
              /org/{{ workspace.slug }}
            </ULink>

            <UTooltip
              v-else-if="!isPersonal"
              text="Contact us to claim a public URL for your organization"
            >
              <span class="flex items-center gap-1.5">
                <UIcon name="i-lucide-globe" class="size-4" />
                No public page
              </span>
            </UTooltip>
          </div>
        </div>
      </div>

      <UButton
        color="neutral"
        variant="soft"
        size="sm"
        :trailing-icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        class="max-w-full shrink-0 self-start font-mono text-xs sm:self-auto"
        :aria-label="copied ? 'Copied' : 'Copy workspace ID'"
        @click="copy(workspaceid)"
      >
        <span class="truncate">{{ workspaceid }}</span>
      </UButton>
    </section>

    <!-- Image -->
    <ImageUpload
      v-if="isOwner"
      :url="`/api/workspaces/${workspaceid}/image`"
      title="Workspace image"
      description="Shown wherever the workspace is listed, and on its public page if it has one."
      square
      :image-url="workspace?.imageUrl"
      :fallback="entityAvatarUrl(workspaceid)"
      :on-changed="imageChanged"
    />

    <!-- Details -->
    <UForm
      :schema="schema"
      :state="state"
      :disabled="!isOwner"
      class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
      @submit="updateWorkspaceDetails"
    >
      <div class="flex flex-col gap-1 px-6 pt-5">
        <h2 class="text-lg font-semibold">Workspace details</h2>

        <p class="text-sm text-(--ui-text-muted)">
          A workspace is where you organize collections and collaborate with
          your team.
        </p>
      </div>

      <div class="flex flex-col gap-5 p-6">
        <UFormField
          label="Name"
          name="title"
          required
          :hint="`${state.title.length}/${TITLE_MAX}`"
          :help="
            isPersonal
              ? 'This is your private workspace. Only you can see it.'
              : undefined
          "
        >
          <UInput
            v-model="state.title"
            placeholder="e.g. Neuroscience Lab"
            :maxlength="TITLE_MAX"
            class="w-full"
            size="lg"
          />
        </UFormField>

        <UFormField
          label="Description"
          name="description"
          :hint="`${state.description.length}/${DESCRIPTION_MAX}`"
          help="Shown at the top of the workspace page."
        >
          <UTextarea
            v-model="state.description"
            placeholder="What is this workspace for?"
            :maxlength="DESCRIPTION_MAX"
            :rows="4"
            autoresize
            class="w-full"
            size="lg"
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
            :disabled="!isOwner || !isDirty"
          >
            Save changes
          </UButton>
        </div>
      </div>
    </UForm>

    <!-- Import -->
    <section
      class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
    >
      <div class="flex flex-col gap-1 px-6 pt-5">
        <div class="flex items-center gap-2">
          <h2 class="text-lg font-semibold">Import a collection</h2>

          <UBadge color="info" variant="subtle" size="sm">Beta</UBadge>
        </div>

        <p class="text-sm text-(--ui-text-muted)">
          Restore a collection from the JSON file downloaded with
          <span class="font-medium text-(--ui-text)">Download metadata</span>

          &rarr; <span class="font-medium text-(--ui-text)">JSON</span> on a
          collection page. Other JSON files and XML exports can't be imported.
          It will be added to this workspace as a new collection.
        </p>
      </div>

      <div class="p-6">
        <UFileUpload
          v-model="importFile"
          accept="application/json,.json"
          icon="i-lucide-file-json"
          label="Drop your export file here"
          description="Collection export (.json) only"
          layout="list"
          :disabled="importLoading"
          class="min-h-40 w-full"
        />
      </div>

      <div
        class="flex items-center justify-end border-t border-(--ui-border) bg-(--ui-bg-muted) px-6 py-3"
      >
        <UButton
          color="primary"
          icon="i-lucide-upload"
          :loading="importLoading"
          :disabled="!importFile"
          @click="importCollection"
        >
          Import collection
        </UButton>
      </div>
    </section>

    <!-- Danger zone -->
    <section class="flex flex-col gap-3">
      <h2 class="text-lg font-semibold text-(--ui-error)">Danger zone</h2>

      <div
        class="flex flex-col gap-4 rounded-xl border border-(--ui-error)/30 bg-(--ui-bg) p-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex flex-col gap-1">
          <span class="font-medium">Delete this workspace</span>

          <p class="text-sm text-(--ui-text-muted)">
            <template v-if="isPersonal">
              Your personal workspace can't be deleted.
            </template>

            <template v-else>
              Permanently remove this workspace. Collections and resources are
              not deleted, but you will lose access to them.
            </template>
          </p>
        </div>

        <UModal
          v-model:open="deleteModalOpen"
          title="Delete workspace"
          :ui="{ footer: 'justify-end' }"
        >
          <UButton
            color="error"
            variant="soft"
            icon="i-lucide-trash-2"
            class="shrink-0"
            :disabled="isPersonal || !isOwner"
          >
            Delete workspace
          </UButton>

          <template #body>
            <div class="flex flex-col gap-4">
              <UAlert
                color="error"
                variant="subtle"
                icon="i-lucide-triangle-alert"
                title="This action cannot be undone"
                description="Collections and resources in this workspace are not deleted, but you and your team will lose access to them."
              />

              <UFormField
                :label="`Type “${workspace?.title}” to confirm`"
                name="confirm"
              >
                <UInput
                  v-model="deleteConfirmText"
                  :placeholder="workspace?.title"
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
              :disabled="!deleteConfirmed"
              @click="deleteWorkspace"
            >
              Delete workspace
            </UButton>
          </template>
        </UModal>
      </div>
    </section>
  </div>
</template>
