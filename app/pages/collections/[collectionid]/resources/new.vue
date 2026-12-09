<script setup lang="ts">
import type { FormSubmitEvent, FormError } from "#ui/types";

import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";
import RESOURCE_SUB_TYPE_JSON from "@/assets/json/resource-sub-type.json";
import PREFIX_JSON from "@/assets/json/prefix.json";

definePageMeta({
  name: "resource:new",
  layout: "app-layout",
  middleware: ["auth"],
});

useSeoMeta({ title: "Add a new resource" });

const config = useRuntimeConfig();

const toast = useToast();
const route = useRoute();

const resourceTypeOptions = RESOURCE_TYPE_JSON;
const resourceSubTypeOptions = RESOURCE_SUB_TYPE_JSON;
const identifierTypeOptions = PREFIX_JSON.map((i) => ({
  ...i,
  type: "item" as const,
}));

const { collectionid } = route.params as {
  collectionid: string;
};

const createForm = useTemplateRef("createForm");

const loading = ref(false);

const validateForm = (): FormError[] => {
  const errrors = [];

  if (!state.title) {
    errrors.push({ name: "title", message: "Title is required" });
  }

  if (!state.description) {
    errrors.push({ name: "description", message: "Description is required" });
  }

  if (!state.identifier) {
    errrors.push({ name: "identifier", message: "Identifier is required" });
  }

  if (!state.identifierType) {
    errrors.push({
      name: "identifierType",
      message: "Identifier type is required",
    });
  }

  if (state.identifierType && state.identifier) {
    const identifierError = validateIdentifier(
      state.identifierType,
      state.identifier,
    );

    if (identifierError) {
      errrors.push({ name: "identifier", message: identifierError });
    }
  }

  if (!state.resourceType) {
    errrors.push({
      name: "resourceType",
      message: "Resource type is required",
    });
  }

  return errrors;
};

const mockResourceData = mockResource();

const state = reactive({
  title: mockResourceData.title,
  description: mockResourceData.description,
  identifier: mockResourceData.identifier,
  identifierType: mockResourceData.identifierType,
  resourceSubType: "",
  resourceType: mockResourceData.resourceType,
  versionLabel: mockResourceData.versionLabel,
});

const basePath = `/collections/${collectionid}`;

const UNKNOWN_TYPE = {
  icon: "i-lucide-file-plus",
  label: "Unknown",
  value: "unknown",
};

const selectedResourceType = computed(
  () =>
    RESOURCE_TYPE_JSON.find((i) => i.value === state.resourceType) ??
    UNKNOWN_TYPE,
);

const selectedIdentifierType = computed(() =>
  identifierTypeOptions.find((i) => i.value === state.identifierType),
);

const identifierPreviewUrl = computed(() => {
  if (!state.identifierType || !state.identifier) {
    return undefined;
  }

  if (validateIdentifier(state.identifierType, state.identifier)) {
    return undefined;
  }

  return state.identifierType === "url"
    ? safeHttpUrl(state.identifier)
    : `https://identifiers.org/${state.identifierType}/${state.identifier}`;
});

const DESCRIPTION_LIMIT = 1000;

async function onSubmit(event: FormSubmitEvent<typeof state>) {
  const body = {
    title: event.data.title,
    description: event.data.description,
    identifier: event.data.identifier,
    identifierType: event.data.identifierType,
    resourceSubType: event.data.resourceSubType,
    resourceType: event.data.resourceType,
    versionLabel: event.data.versionLabel,
  };

  loading.value = true;

  await $fetch(`/api/collections/${collectionid}/resources`, {
    body,
    method: "POST",
  })
    .then(() => {
      loading.value = false;

      toast.add({
        title: "Success",
        color: "success",
        description: "We created a new resource",
        icon: "material-symbols:check-circle-outline",
      });

      // navigate to resources page
      navigateTo(`${basePath}/resources`);
    })
    .catch((error) => {
      loading.value = false;

      console.log(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't create a new resource",
        icon: "material-symbols:error",
      });
    })
    .finally(() => {
      loading.value = false;
    });
}

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const disableEditing = computed(() => {
  return (
    collectionPermissionGetLoading.value ||
    !collectionPermissionAbility.value.includes("edit")
  );
});
</script>

<template>
  <UContainer>
    <UPage>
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
              :name="selectedResourceType.icon"
              class="size-6 text-(--ui-primary)"
            />
          </div>

          <div class="flex min-w-0 flex-col gap-1">
            <h1 class="text-2xl font-bold text-pretty sm:text-3xl">
              Add a resource
            </h1>

            <p class="text-sm text-(--ui-text-muted)">
              Link a paper, dataset, software or other output to this
              collection.
            </p>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <UButton
            :to="`${basePath}/resources`"
            color="neutral"
            variant="outline"
          >
            Cancel
          </UButton>

          <UButton
            color="primary"
            icon="i-lucide-plus"
            :loading="loading"
            :disabled="disableEditing"
            @click="createForm?.submit()"
          >
            Add resource
          </UButton>
        </div>
      </div>

      <UPageBody>
        <UAlert
          v-if="!collectionPermissionGetLoading && disableEditing"
          color="neutral"
          variant="subtle"
          icon="i-lucide-lock"
          title="Read-only"
          description="You don't have permission to add resources to this collection."
          class="mb-6"
        />

        <UForm
          ref="createForm"
          :validate="validateForm"
          :state="state"
          :disabled="disableEditing"
          class="grid grid-cols-1 gap-6 lg:grid-cols-3"
          @submit="onSubmit"
        >
          <!-- Main column -->
          <div class="flex min-w-0 flex-col gap-6 lg:col-span-2">
            <UCard>
              <template #header>
                <h2 class="font-semibold">Details</h2>

                <p class="text-sm text-(--ui-text-muted)">
                  How this resource is described to people browsing the
                  collection.
                </p>
              </template>

              <div class="flex flex-col gap-5">
                <UFormField label="Title" name="title" required>
                  <UInput
                    v-model="state.title"
                    size="lg"
                    placeholder="e.g. Dataset for retinal imaging study"
                    class="w-full"
                  />
                </UFormField>

                <UFormField label="Description" name="description" required>
                  <template #hint>
                    <span
                      class="text-xs tabular-nums"
                      :class="
                        (state.description?.length ?? 0) > DESCRIPTION_LIMIT
                          ? 'text-(--ui-error)'
                          : 'text-(--ui-text-dimmed)'
                      "
                    >
                      {{ state.description?.length ?? 0 }} /
                      {{ DESCRIPTION_LIMIT }}
                    </span>
                  </template>

                  <UTextarea
                    v-model="state.description"
                    :rows="4"
                    :maxrows="10"
                    autoresize
                    size="lg"
                    placeholder="A short summary of what this resource contains and why it is part of the collection."
                    class="w-full"
                  />
                </UFormField>
              </div>
            </UCard>

            <UCard>
              <template #header>
                <h2 class="font-semibold">Identifier</h2>

                <p class="text-sm text-(--ui-text-muted)">
                  A persistent identifier lets others resolve and cite this
                  resource.
                </p>
              </template>

              <div class="flex flex-col gap-5">
                <div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  <UFormField
                    label="Type"
                    name="identifierType"
                    required
                    class="sm:col-span-1"
                  >
                    <USelectMenu
                      v-model="state.identifierType"
                      value-key="value"
                      :items="identifierTypeOptions"
                      :search-input="{ placeholder: 'Search types...' }"
                      placeholder="DOI"
                      :disabled="disableEditing"
                      class="w-full"
                      size="lg"
                    />
                  </UFormField>

                  <UFormField
                    label="Identifier"
                    name="identifier"
                    required
                    class="sm:col-span-2"
                  >
                    <UInput
                      v-model="state.identifier"
                      :placeholder="selectedIdentifierType?.placeholder || ''"
                      :disabled="disableEditing"
                      class="w-full font-mono"
                      size="lg"
                    />
                  </UFormField>
                </div>

                <div
                  v-if="identifierPreviewUrl"
                  class="flex min-w-0 items-center gap-2 rounded-md bg-(--ui-bg-elevated) px-3 py-2 text-sm"
                >
                  <UIcon
                    name="i-lucide-link"
                    class="size-4 shrink-0 text-(--ui-text-muted)"
                  />

                  <span class="shrink-0 text-(--ui-text-muted)">
                    Resolves to
                  </span>

                  <ULink
                    :to="identifierPreviewUrl"
                    target="_blank"
                    class="truncate font-mono text-(--ui-primary) hover:underline"
                  >
                    {{ identifierPreviewUrl }}
                  </ULink>
                </div>
              </div>
            </UCard>
          </div>

          <!-- Sidebar -->
          <div class="flex min-w-0 flex-col gap-6">
            <UCard>
              <template #header>
                <h2 class="font-semibold">Classification</h2>
              </template>

              <div class="flex flex-col gap-5">
                <UFormField
                  label="Resource type"
                  name="resourceType"
                  required
                  help="The kind of resource you are linking to."
                >
                  <USelectMenu
                    v-model="state.resourceType"
                    value-key="value"
                    :items="resourceTypeOptions"
                    :icon="selectedResourceType.icon"
                    :search-input="{ placeholder: 'Search types...' }"
                    placeholder="Select a type"
                    class="w-full"
                    size="lg"
                  />
                </UFormField>

                <UFormField
                  v-if="config.public.ENABLE_RESOURCES_SUBTYPE"
                  label="Sub type"
                  name="resourceSubType"
                >
                  <USelectMenu
                    v-model="state.resourceSubType"
                    value-key="value"
                    :items="resourceSubTypeOptions"
                    :search-input="{ placeholder: 'Search sub types...' }"
                    placeholder="Optional"
                    class="w-full"
                    size="lg"
                  />
                </UFormField>
              </div>
            </UCard>

            <UCard>
              <template #header>
                <h2 class="font-semibold">Version</h2>
              </template>

              <UFormField
                label="Version label"
                name="versionLabel"
                help="Recommended to track changes to this resource across collection versions."
              >
                <UInput
                  v-model="state.versionLabel"
                  placeholder="v1.0.0"
                  icon="i-lucide-tag"
                  class="w-full"
                  size="lg"
                />
              </UFormField>
            </UCard>
          </div>
        </UForm>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
