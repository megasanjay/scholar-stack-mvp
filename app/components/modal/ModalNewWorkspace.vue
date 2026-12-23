<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

import { useWorkspaceStore } from "@/stores/workspace";

const toast = useToast();

const workspaceStore = useWorkspaceStore();

const createForm = useTemplateRef("createForm");

const loading = ref(false);

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z
    .string()
    .max(
      MAX_DESCRIPTION_LENGTH,
      `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer`,
    ),
});

type Schema = z.output<typeof schema>;

const state = reactive({
  name: "",
  description: "",
});

async function onSubmit(event: FormSubmitEvent<Schema>) {
  const body = {
    title: event.data.name,
    description: event.data.description,
  };

  loading.value = true;

  await $fetch("/api/workspaces", {
    body,
    method: "POST",
  })
    .then((res) => {
      loading.value = false;

      workspaceStore.hideNewWorkspaceModal();

      state.name = "";
      state.description = "";

      toast.add({
        title: "Workspace created",
        color: "success",
        description: "You can now access your workspace",
        icon: "i-lucide-circle-check",
      });

      navigateTo(`/workspaces/${res.workspace.id}`);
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
    v-model:open="workspaceStore.newWorkspaceModalIsOpen"
    title="Create a new workspace"
    description="A shared space for your team's collections."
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
        <UFormField label="Name" name="name" required>
          <UInput
            v-model="state.name"
            :maxlength="MAX_WORKSPACE_TITLE_LENGTH"
            placeholder="e.g. Ophthalmology Research Lab"
            class="w-full"
            autofocus
          />
        </UFormField>

        <UFormField label="Description" name="description">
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
            placeholder="Who this workspace is for and what it holds"
            :rows="3"
            :maxrows="5"
            :maxlength="MAX_DESCRIPTION_LENGTH"
            autoresize
            class="w-full"
          />
        </UFormField>
      </UForm>
    </template>

    <template #footer>
      <UButton
        color="neutral"
        variant="ghost"
        :disabled="loading"
        @click="workspaceStore.hideNewWorkspaceModal()"
      >
        Cancel
      </UButton>

      <UButton
        type="submit"
        :loading="loading"
        trailing-icon="i-heroicons-arrow-right-20-solid"
        @click="createForm?.submit()"
      >
        Create workspace
      </UButton>
    </template>
  </UModal>
</template>
