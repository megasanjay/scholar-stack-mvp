<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";

import { useCollectionStore } from "@/stores/collection";
import { useWorkspaceStore } from "@/stores/workspace";

const toast = useToast();
const route = useRoute();

const collectionStore = useCollectionStore();
const workspaceStore = useWorkspaceStore();

// Mounted once for the whole app, so the workspace is picked in the form.
// Workspace pages have it in the URL; collection pages record it in the store.
const contextWorkspaceId = computed(() => {
  if (route.params.workspaceid) return route.params.workspaceid as string;

  return route.params.collectionid ? workspaceStore.currentWorkspaceId : "";
});

const {
  data: workspaces,
  execute: fetchWorkspaces,
  status: workspacesStatus,
} = useLazyFetch("/api/workspaces", {
  immediate: false,
  key: "new-collection-workspaces",
  server: false,
});

const workspaceOptions = computed(() =>
  (workspaces.value ?? []).map((workspace) => ({
    avatar: { alt: "", src: entityAvatarUrl(workspace.id, workspace.imageUrl) },
    label:
      workspace.type === "personal"
        ? `${workspace.title || "Personal"} (personal)`
        : workspace.title || "Untitled workspace",
    value: workspace.id,
  })),
);

const defaultWorkspaceId = () =>
  contextWorkspaceId.value ||
  workspaces.value?.find((workspace) => workspace.type === "personal")?.id ||
  workspaces.value?.[0]?.id ||
  "";

const COLLECTION_TYPE_DESCRIPTIONS: Record<string, string> = {
  organization: "Work from a team, group or institution",
  other: "Anything that doesn't fit the other types",
  person: "One person's work across projects",
  project:
    "Everything behind one piece of work, such as a study, book or story",
};

const collectionTypeOptions = COLLECTION_TYPE_JSON;

const createForm = useTemplateRef("createForm");

const loading = ref(false);

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z
    .string()
    .min(1, "Description is required")
    .max(
      MAX_DESCRIPTION_LENGTH,
      `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer`,
    ),
  type: z.string().min(1, "Collection type is required"),
  workspaceId: z.string().min(1, "Choose a workspace"),
});

type Schema = z.output<typeof schema>;

const mockCollectionData = mockCollection();

const state = reactive({
  name: mockCollectionData.name,
  description: mockCollectionData.description,
  type: "project",
  workspaceId: "",
});

// Refresh the list each time so newly created workspaces show up
watch(
  () => collectionStore.newCollectionModalIsOpen,
  async (isOpen) => {
    if (!isOpen) return;

    state.workspaceId = contextWorkspaceId.value;

    await fetchWorkspaces();

    if (!state.workspaceId) state.workspaceId = defaultWorkspaceId();
  },
);

async function onSubmit(event: FormSubmitEvent<Schema>) {
  const body = {
    title: event.data.name,
    description: event.data.description,
    type: event.data.type,
  };

  loading.value = true;

  await $fetch(`/api/workspaces/${event.data.workspaceId}/collections`, {
    body,
    method: "POST",
  })
    .then((res) => {
      loading.value = false;

      collectionStore.hideNewCollectionModal();

      toast.add({
        title: "Collection created",
        color: "success",
        description: "You can now access your collection",
        icon: "i-lucide-circle-check",
      });

      navigateTo(`/collections/${res.collectionId}`);
    })
    .catch((err) => {
      loading.value = false;

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: err.data?.statusMessage,
        icon: "i-lucide-circle-alert",
      });

      console.error(err);
    })
    .finally(() => {
      loading.value = false;
    });
}
</script>

<template>
  <UModal
    v-model:open="collectionStore.newCollectionModalIsOpen"
    title="Create a new collection"
    description="Group related datasets, software and papers together."
    :ui="{ footer: 'justify-end' }"
  >
    <template #body>
      <UForm
        ref="createForm"
        :schema="schema"
        :state="state"
        class="flex flex-col gap-4"
        @submit="onSubmit"
      >
        <UFormField label="Workspace" name="workspaceId" required>
          <USelectMenu
            v-model="state.workspaceId"
            :items="workspaceOptions"
            value-key="value"
            :avatar="
              workspaceOptions.find((o) => o.value === state.workspaceId)
                ?.avatar
            "
            :loading="workspacesStatus === 'pending'"
            :search-input="workspaceOptions.length > 6"
            placeholder="Select a workspace"
            class="w-full"
          />
        </UFormField>

        <UFormField label="Name" name="name" required>
          <UInput
            v-model="state.name"
            :maxlength="MAX_COLLECTION_TITLE_LENGTH"
            placeholder="e.g. Sources for my river pollution story"
            class="w-full"
            autofocus
          />
        </UFormField>

        <UFormField label="Description" name="description" required>
          <template #hint>
            <span
              class="text-xs tabular-nums"
              :class="
                state.description.length > MAX_DESCRIPTION_LENGTH
                  ? 'text-error'
                  : 'text-muted'
              "
            >
              {{ state.description.length }}/{{ MAX_DESCRIPTION_LENGTH }}
            </span>
          </template>

          <UTextarea
            v-model="state.description"
            placeholder="What this collection contains and why"
            :rows="3"
            :maxrows="5"
            :maxlength="MAX_DESCRIPTION_LENGTH"
            autoresize
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="Type"
          name="type"
          :help="COLLECTION_TYPE_DESCRIPTIONS[state.type]"
          required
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
      </UForm>
    </template>

    <template #footer>
      <UButton
        color="neutral"
        variant="ghost"
        :disabled="loading"
        @click="collectionStore.hideNewCollectionModal()"
      >
        Cancel
      </UButton>

      <UButton
        type="submit"
        :loading="loading"
        trailing-icon="i-heroicons-arrow-right-20-solid"
        @click="createForm?.submit()"
      >
        Create collection
      </UButton>
    </template>
  </UModal>
</template>
