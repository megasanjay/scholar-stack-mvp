<script setup lang="ts">
import type { FormSubmitEvent, FormError } from "#ui/types";

import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

definePageMeta({
  name: "resource:edit",
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "columns",
});

useSeoMeta({ title: "Edit resource" });

const toast = useToast();
const route = useRoute();

const { collectionid, resourceid } = route.params as {
  collectionid: string;
  resourceid: string;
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
  } else if (state.description.length > MAX_RESOURCE_DESCRIPTION_LENGTH) {
    errrors.push({
      name: "description",
      message: `Description must be ${MAX_RESOURCE_DESCRIPTION_LENGTH} characters or fewer`,
    });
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
      savedIdentifier.value,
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

  if (
    !state.versionLabel &&
    resource.value?.versionLabelIsRequired &&
    !isCarriedOver.value
  ) {
    errrors.push({
      name: "versionLabel",
      message:
        "Version label is required to keep track of changes to your resource across versions.",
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
  resourceSubType: undefined as string | undefined,
  resourceType: "",
  versionLabel: mockResourceData.versionLabel,
});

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

  navigateTo(`/collections/${collectionid}`);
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

    navigateTo(`/collections/${collectionid}/resources`);

    throw new Error("Resource marked for deletion");
  }

  state.title = resource.value.title || mockResourceData.title;
  state.description =
    resource.value.description || mockResourceData.description;
  state.identifier = resource.value.identifier || mockResourceData.identifier;
  state.identifierType =
    resource.value.identifierType || mockResourceData.identifierType;
  state.resourceType = resource.value.resourceType || "Other";
  // Sub types retired from the list, or not under this type, are dropped
  state.resourceSubType = isValidResourceSubType(
    state.resourceType,
    resource.value.resourceSubType,
  )
    ? (resource.value.resourceSubType ?? undefined)
    : undefined;
  state.versionLabel = resource.value.versionLabel || "";
}

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const disableEditing = computed(() => {
  return (
    collectionPermissionGetLoading.value ||
    !collectionPermissionAbility.value.includes("edit")
  );
});

const basePath = `/collections/${collectionid}`;

// A resource carried over from a published version keeps the identifier and
// version label it was published with. Changing them means creating a new
// version of the resource instead.
const isCarriedOver = computed(
  () =>
    !!(
      resource.value &&
      "action" in resource.value &&
      resource.value.action !== "create"
    ),
);

const UNKNOWN_TYPE = {
  icon: "mdi:file-question",
  label: "Unknown",
  value: "unknown",
};

const selectedResourceType = computed(
  () =>
    RESOURCE_TYPE_JSON.find((i) => i.value === state.resourceType) ??
    UNKNOWN_TYPE,
);

const selectedIdentifierType = computed(() =>
  findIdentifierType(state.identifierType),
);

useSuggestedResourceType(state);

const {
  fixedIdentifier,
  onIdentifierChange,
  onIdentifierInput,
  onIdentifierTypeChosen,
  savedIdentifier,
} = useIdentifierInput(
  state,
  () => {
    createForm.value?.validate({
      name: ["identifier", "identifierType"],
      silent: true,
    });
  },
  () => isCarriedOver.value,
);

const identifierPreviewUrl = computed(() => {
  if (
    !state.identifierType ||
    !state.identifier ||
    isHijackedIdentifierType(state.identifierType)
  ) {
    return undefined;
  }

  if (validateIdentifier(state.identifierType, savedIdentifier.value)) {
    return undefined;
  }

  return state.identifierType === "url"
    ? safeHttpUrl(savedIdentifier.value)
    : `https://identifiers.org/${state.identifierType}/${savedIdentifier.value}`;
});

// Show where the link lands; the href still goes through identifiers.org
const identifierDisplayUrl = computed(() =>
  identifierPreviewUrl.value
    ? (getProviderUrl(state.identifierType, savedIdentifier.value) ??
      identifierPreviewUrl.value)
    : undefined,
);

const initialState = ref(JSON.stringify(state));

const isDirty = computed(() => JSON.stringify(state) !== initialState.value);

const DESCRIPTION_LIMIT = MAX_RESOURCE_DESCRIPTION_LENGTH;

async function onSubmit(event: FormSubmitEvent<typeof state>) {
  const b = {
    title: event.data.title || "",
    description: event.data.description || "",
    identifier: savedIdentifier.value,
    identifierType: event.data.identifierType || "",
    resourceSubType: event.data.resourceSubType || "",
    resourceType: event.data.resourceType || "",
    versionLabel: event.data.versionLabel || "",
  };

  loading.value = true;

  await $fetch(`/api/collections/${collectionid}/resources/${resourceid}`, {
    body: JSON.stringify(b),
    method: "PUT",
  })
    .then(() => {
      loading.value = false;
      initialState.value = JSON.stringify(state);

      toast.add({
        title: "Success",
        color: "success",
        description: "Your resource has been updated",
        icon: "i-lucide-circle-check",
      });

      // navigate to the resource
      navigateTo(`${basePath}/resources/${resourceid}`);
    })
    .catch((error) => {
      console.log(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: conflictMessage(error) ?? "We couldn't save your resource",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      loading.value = false;
    });
}
</script>

<template>
  <UContainer>
    <UPage>
      <div class="pt-8">
        <UButton
          :to="`${basePath}/resources/${resourceid}`"
          color="neutral"
          variant="link"
          size="sm"
          icon="i-lucide-arrow-left"
          class="px-0"
        >
          Back to resource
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
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-2xl font-bold text-pretty sm:text-3xl">
                Edit resource
              </h1>

              <UBadge
                v-if="isDirty"
                color="warning"
                variant="subtle"
                icon="i-lucide-circle-dot"
              >
                Unsaved changes
              </UBadge>
            </div>

            <p class="truncate text-sm text-(--ui-text-muted)">
              {{ resource?.title || "Untitled resource" }}
            </p>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <UButton
            :to="`${basePath}/resources/${resourceid}`"
            color="neutral"
            variant="outline"
          >
            Cancel
          </UButton>

          <UButton
            color="primary"
            icon="i-lucide-save"
            :loading="loading"
            :disabled="disableEditing || !isDirty"
            @click="createForm?.submit()"
          >
            Save changes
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
          description="You don't have permission to edit resources in this collection."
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
                    :maxlength="MAX_RESOURCE_TITLE_LENGTH"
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
                  Use the identifier from wherever this resource lives. There
                  are more than 700 types to choose from, covering data
                  repositories, scientific databases, archives and registries.
                  Use a URL if it has nothing more permanent.
                  <ULink to="/identifiers" target="_blank" class="text-primary"
                    >See all types</ULink
                  >
                </p>
              </template>

              <div class="flex flex-col gap-5">
                <UAlert
                  v-if="isCarriedOver"
                  color="info"
                  variant="subtle"
                  icon="i-lucide-info"
                  description="This resource was carried over from a published version, so its identifier and version label can't be changed. Use Create new version on the resource page to give it a new identifier."
                />

                <div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  <UFormField
                    label="Type"
                    name="identifierType"
                    required
                    class="sm:col-span-1"
                  >
                    <IdentifierTypeSelect
                      v-model="state.identifierType"
                      :disabled="isCarriedOver || disableEditing"
                      size="lg"
                      @update:model-value="onIdentifierTypeChosen"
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
                      :disabled="isCarriedOver || disableEditing"
                      class="w-full font-mono"
                      size="lg"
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
                    {{ identifierDisplayUrl }}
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
                  help="Pick the most specific kind that fits."
                >
                  <ResourceTypePicker
                    v-model:type="state.resourceType"
                    v-model:sub-type="state.resourceSubType"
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
                :required="resource?.versionLabelIsRequired"
                :help="
                  isCarriedOver
                    ? 'Fixed for a published resource. Create a new version to change it.'
                    : resource?.versionLabelIsRequired
                      ? 'Required to track changes to this resource across collection versions.'
                      : 'Recommended to track changes to this resource across collection versions.'
                "
              >
                <UInput
                  v-model="state.versionLabel"
                  :maxlength="MAX_VERSION_LABEL_LENGTH"
                  placeholder="v1.0.0"
                  :disabled="isCarriedOver || disableEditing"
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
