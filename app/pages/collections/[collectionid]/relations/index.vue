<script setup lang="ts">
import type { FormError, FormErrorEvent } from "#ui/types";

import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "list",
});

useSeoMeta({ title: "Relations" });

const toast = useToast();
const route = useRoute();

const collectionStore = useCollectionStore();

const { collectionid } = route.params as {
  collectionid: string;
};

const createForm = useTemplateRef("createForm");

const relationTypeOptions = RELATION_TYPE_JSON.map((i) => ({
  label: i.label,
  value: i.value,
}));
const resourceTypeOptions = RESOURCE_TYPE_JSON;

const TARGET_LOCATIONS = [
  {
    icon: "mdi:folder-outline",
    label: "In this collection",
    value: "internal",
  },
  {
    icon: "mdi:earth",
    label: "Elsewhere (any identifier)",
    value: "external",
  },
];

interface RelationResourceOption {
  action: string | null;
  disabled?: boolean;
  label: string;
  resourceType?: string;
  value: string;
  versionLabel?: string | null;
}

const showRelationDrawer = ref(false);
const savingRelation = ref(false);

const drawerAction = ref<"Add" | "Edit">("Add");

/**
 * The drawer keeps the target of both locations so switching between
 * "In this collection" and "Elsewhere" doesn't lose what was typed.
 */
const form = reactive({
  id: "",
  external: true,
  externalTarget: "",
  internalTarget: undefined as string | undefined,
  originalRelationId: null as string | null,
  resourceType: undefined as string | undefined,
  source: undefined as string | undefined,
  targetType: undefined as string | undefined,
  type: undefined as string | undefined,
});

const targetLocation = computed({
  get: () => (form.external ? "external" : "internal"),
  set: (value: string) => {
    form.external = value === "external";
  },
});

// A relation carried over from a published version keeps its target
const targetLocked = computed(() => !!form.originalRelationId);

const targetLocationOptions = computed(() =>
  TARGET_LOCATIONS.map((option) => ({
    ...option,
    disabled: targetLocked.value && option.value !== targetLocation.value,
  })),
);

const formTarget = computed(() =>
  form.external ? form.externalTarget.trim() : form.internalTarget,
);

const validateForm = (): FormError[] => {
  const errors: FormError[] = [];

  if (!form.source) {
    errors.push({ name: "source", message: "Choose a resource" });
  }

  if (!form.type) {
    errors.push({ name: "type", message: "Choose a relationship" });
  }

  if (!form.external) {
    if (!form.internalTarget) {
      errors.push({ name: "internalTarget", message: "Choose a resource" });
    }

    return errors;
  }

  if (!form.externalTarget.trim()) {
    errors.push({ name: "externalTarget", message: "Enter an identifier" });
  }

  if (!form.targetType) {
    errors.push({ name: "targetType", message: "Choose an identifier type" });
  } else if (form.externalTarget.trim()) {
    const targetError = validateIdentifier(
      form.targetType,
      form.externalTarget.trim(),
    );

    if (targetError) {
      errors.push({ name: "externalTarget", message: targetError });
    }
  }

  if (!form.resourceType) {
    errors.push({ name: "resourceType", message: "Choose a resource type" });
  }

  return errors;
};

const currentCollection = computed(() => {
  return collectionStore.collection || { version: { published: false } };
});

const allRelations = ref<AllRelationsItem[]>([]);

const { data, error } = await useFetch(
  `/api/collections/${collectionid}/relations`,
  {},
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your relations",
    icon: "i-lucide-circle-alert",
  });

  navigateTo(`/collections/${collectionid}`);
}

if (data.value) {
  allRelations.value = data.value;
}

const refreshRelations = async () => {
  allRelations.value = await $fetch(
    `/api/collections/${collectionid}/relations`,
  );
};

const isAgentChange = ({ action, agentName }: AllRelationsItem) =>
  !!agentName && !!action && action !== "clone";

const agentChangeCount = computed(
  () => allRelations.value.filter(isAgentChange).length,
);

// Set by the link in a review request's notification
const showAgentOnly = ref(route.query.changes === "agents");

const groupedResources = computed(() => {
  const grouped: GGR = {};

  for (const relation of allRelations.value) {
    if (showAgentOnly.value && !isAgentChange(relation)) {
      continue;
    }

    if (!relation.source) {
      continue;
    }

    const sourceGroup = (grouped[relation.source] ??= {
      name: relation.sourceName || "Untitled Resource",
      relations: {},
      versionLabel: relation.sourceVersionLabel || "",
    });

    (sourceGroup.relations[relation.type] ??= []).push(relation);
  }

  return grouped;
});

const sourceResourceList = ref<RelationResourceOption[]>([]);
const sourceResourceListLoadingIndicator = ref(false);

const targetResourceList = ref<RelationResourceOption[]>([]);
const targetResourceListLoadingIndicator = ref(false);

const getSourceResourceList = async () => {
  sourceResourceListLoadingIndicator.value = true;

  await $fetch<RelationResourceOption[]>(
    `/api/collections/${collectionid}/relation-sources`,
  )
    .then((response) => {
      // Deleted resources and ones left over from an old version can't
      // take new relations
      sourceResourceList.value = response.map((resource) => ({
        ...resource,
        disabled: !resource.action || resource.action === "delete",
      }));
    })
    .catch((error) => {
      console.error(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't load the resources in this collection",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      sourceResourceListLoadingIndicator.value = false;
    });
};

const getTargetResourceList = async () => {
  targetResourceListLoadingIndicator.value = true;

  await $fetch<RelationResourceOption[]>(
    `/api/collections/${collectionid}/resources`,
  )
    .then((response) => {
      targetResourceList.value = response;
    })
    .catch((error) => {
      console.error(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't load the resources in this collection",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      targetResourceListLoadingIndicator.value = false;
    });
};

const targetResourceOptions = computed(() =>
  targetResourceList.value.map((resource) => ({
    ...resource,
    disabled: resource.value === form.source || resource.action === "delete",
  })),
);

// A resource can't relate to itself
watch(
  () => form.source,
  (source) => {
    if (source && form.internalTarget === source) {
      form.internalTarget = undefined;
    }
  },
);

const getRelationName = (relationType: string) => {
  const relation = relationTypeOptions.find((r) => r.value === relationType);

  return relation?.label || relationType;
};

const getResourceTypeName = (resourceType: string) => {
  const resource = RESOURCE_TYPE_JSON.find((r) => r.value === resourceType);

  return resource?.label || resourceType;
};

const getResourceTypeIcon = (resourceType: string | null) =>
  RESOURCE_TYPE_JSON.find((r) => r.value === resourceType)?.icon ||
  "i-lucide-file-question";

const getRelationStatus = (action: string | null) => {
  switch (action) {
    case "create":
      return { color: "success" as const, label: "New" };
    case "update":
      return { color: "info" as const, label: "Updated" };
    case "delete":
      return { color: "error" as const, label: "Marked for deletion" };
    default:
      return null;
  }
};

const countRelations = (relations: GR) =>
  Object.values(relations).reduce((total, list) => total + list.length, 0);

/**
 * Identifier type detection. Once the user picks a type themselves we stop
 * overriding it.
 */
const targetTypeChosenByUser = ref(false);
const detectedTargetType = ref<string | null>(null);

watch(
  () => form.externalTarget,
  (value) => {
    if (targetTypeChosenByUser.value) {
      return;
    }

    const detected = detectIdentifier(value);

    detectedTargetType.value = detected?.identifierType ?? null;

    if (detected) {
      form.targetType = detected.identifierType;

      // Resolver URLs (https://doi.org/…) are stored as the bare identifier
      if (detected.identifier !== value.trim()) {
        form.externalTarget = detected.identifier;
      }
    }
  },
);

const onTargetTypeChosen = () => {
  targetTypeChosenByUser.value = true;
  detectedTargetType.value = null;

  // Re-check the identifier against the newly chosen type
  if (form.externalTarget.trim()) {
    createForm.value?.validate({
      name: ["externalTarget", "targetType"],
      silent: true,
    });
  }
};

const selectedIdentifierType = computed(() =>
  findIdentifierType(form.targetType),
);

const externalTargetPreviewUrl = computed(() => {
  const target = form.externalTarget.trim();

  if (
    !form.targetType ||
    !target ||
    isHijackedIdentifierType(form.targetType)
  ) {
    return undefined;
  }

  if (validateIdentifier(form.targetType, target)) {
    return undefined;
  }

  return form.targetType === "url"
    ? safeHttpUrl(target)
    : `https://identifiers.org/${form.targetType}/${target}`;
});

// Show where the link lands; the href still goes through identifiers.org
const externalTargetDisplayUrl = computed(() =>
  externalTargetPreviewUrl.value
    ? (getProviderUrl(form.targetType, form.externalTarget.trim()) ??
      externalTargetPreviewUrl.value)
    : undefined,
);

const externalRelationUrl = (relation: AllRelationsItem) =>
  relation.targetType === "url"
    ? safeHttpUrl(relation.target)
    : isHijackedIdentifierType(relation.targetType)
      ? undefined
      : `https://identifiers.org/${relation.targetType}:${relation.target}`;

/**
 * The relation as a sentence, so the direction of the relationship is clear.
 */
const relationSentence = computed(() => {
  const source = sourceResourceList.value.find((r) => r.value === form.source);

  let target: string | null = null;

  if (form.external) {
    const identifier = form.externalTarget.trim();

    if (identifier) {
      target = form.targetType
        ? `${getIdentifierTypeLabel(form.targetType)} ${identifier}`
        : identifier;
    }
  } else {
    target =
      targetResourceList.value.find((r) => r.value === form.internalTarget)
        ?.label || null;
  }

  return {
    source: source?.label || null,
    target,
    verb: form.type ? getRelationName(form.type).toLowerCase() : null,
  };
});

const resetForm = () => {
  Object.assign(form, {
    id: "",
    external: true,
    externalTarget: "",
    internalTarget: undefined,
    originalRelationId: null,
    resourceType: undefined,
    source: undefined,
    targetType: undefined,
    type: undefined,
  });

  targetTypeChosenByUser.value = false;
  detectedTargetType.value = null;
};

const openAddRelationDrawer = (sourceid = "") => {
  getSourceResourceList();
  getTargetResourceList();

  resetForm();

  drawerAction.value = "Add";

  // Pre-fill the outside target with example data
  const mockTarget = mockTypedIdentifier();

  form.type = "Cites";
  form.resourceType = mockTarget.resourceType;
  form.externalTarget = mockTarget.identifier;
  form.targetType = mockTarget.identifierType;

  if (sourceid) {
    form.source = sourceid;
  }

  showRelationDrawer.value = true;
};

const openEditRelationDrawer = (id: string) => {
  const relation = allRelations.value.find((r) => r.id === id);

  if (!relation) {
    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your relation",
      icon: "i-lucide-circle-alert",
    });

    return;
  }

  getSourceResourceList();
  getTargetResourceList();

  resetForm();

  Object.assign(form, {
    id: relation.id,
    external: relation.external,
    originalRelationId: relation.originalRelationId,
    source: relation.source ?? undefined,
    type: relation.type,
  });

  if (relation.external) {
    form.externalTarget = relation.target || "";
    form.targetType = relation.targetType ?? undefined;
    form.resourceType = relation.resourceType ?? undefined;
    // Keep the saved identifier type
    targetTypeChosenByUser.value = true;
  } else {
    form.internalTarget = relation.target ?? undefined;
  }

  drawerAction.value = "Edit";

  showRelationDrawer.value = true;
};

const relationBeingDeleted = ref("");

const deleteRelation = async (relationid: string) => {
  const relation = allRelations.value.find((r) => r.id === relationid);

  if (!relation) {
    return;
  }

  relationBeingDeleted.value = relationid;

  await $fetch(`/api/collections/${collectionid}/relations/${relationid}`, {
    method: "DELETE",
  })
    .then(() => {
      if (relation.originalRelationId) {
        relation.action = "delete";

        toast.add({
          title: "Relation marked for deletion",
          color: "success",
          description: "Your relation has been marked for deletion",
          icon: "i-lucide-circle-check",
        });
      } else {
        allRelations.value = allRelations.value.filter(
          (r) => r.id !== relationid,
        );

        toast.add({
          title: "Relation deleted",
          color: "success",
          description: "Your relation has been deleted",
          icon: "i-lucide-circle-check",
        });
      }
    })
    .catch((error) => {
      console.error(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't delete your relation",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      relationBeingDeleted.value = "";
    });
};

const relationTargetBody = () =>
  form.external
    ? {
        external: true,
        resourceType: form.resourceType,
        target: form.externalTarget.trim(),
        targetType: form.targetType,
        type: form.type,
      }
    : {
        external: false,
        target: form.internalTarget,
        type: form.type,
      };

const saveRelation = async () => {
  savingRelation.value = true;

  try {
    if (drawerAction.value === "Add") {
      const response = await $fetch(
        `/api/collections/${collectionid}/relations`,
        {
          body: { ...relationTargetBody(), source: form.source },
          method: "POST",
        },
      );

      allRelations.value.push(response.data);

      toast.add({
        title: "Relation added",
        color: "success",
        description: "Your relation has been added",
        icon: "i-lucide-circle-check",
      });
    } else {
      const response = await $fetch(
        `/api/collections/${collectionid}/relations/${form.id}`,
        {
          body: relationTargetBody(),
          method: "PUT",
        },
      );

      if (response.replacedRelationId) {
        // Moving the target in or out of the collection replaces the relation
        await refreshRelations();
      } else {
        const index = allRelations.value.findIndex((r) => r.id === form.id);

        if (index > -1) {
          allRelations.value[index] = response.data;
        } else {
          await refreshRelations();
        }
      }

      toast.add({
        title: "Relation updated",
        color: "success",
        description: "Your relation has been updated",
        icon: "i-lucide-circle-check",
      });
    }

    showRelationDrawer.value = false;
  } catch (error) {
    console.error(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        conflictMessage(error) ??
        (drawerAction.value === "Add"
          ? "We couldn't add your relation"
          : "We couldn't update your relation"),
      icon: "i-lucide-circle-alert",
    });
  } finally {
    savingRelation.value = false;
  }
};

function onError(event: FormErrorEvent) {
  if (event?.errors?.[0]?.id) {
    const element = document.getElementById(event.errors[0].id);

    element?.focus();
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

const relationBeingRestored = ref("");

const restoreRelation = async (relationid: string) => {
  const relation = allRelations.value.find((r) => r.id === relationid);

  if (!relation) {
    return;
  }

  relationBeingRestored.value = relationid;

  await $fetch(`/api/collections/${collectionid}/relations/${relationid}`, {
    method: "PATCH",
  })
    .then((response) => {
      relation.action = response.updatedAction;

      toast.add({
        title: "Relation restored",
        color: "success",
        description: "Your relation has been restored",
        icon: "i-lucide-circle-check",
      });
    })
    .catch((error) => {
      console.error(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't restore your relation",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      relationBeingRestored.value = "";
    });
};

// Other relations from the same source, excluding the one being edited
const otherRelationsFromSource = (source: string) =>
  allRelations.value.filter(
    (r) => r.source === source && r.id !== form.id && r.action !== "delete",
  );

const mirrorRelationExists = computed(() => {
  const source = form.source;
  const target = formTarget.value;

  if (form.external || !source || !target || !form.type) {
    return false;
  }

  const mirror = RELATION_TYPE_JSON.find((r) => r.value === form.type)?.mirror;

  return otherRelationsFromSource(target).some(
    (r) => !r.external && r.target === source && r.type === mirror,
  );
});

const duplicationRelationExists = computed(() => {
  const source = form.source;
  const target = formTarget.value;

  if (!source || !target || !form.type) {
    return false;
  }

  return otherRelationsFromSource(source).some(
    (r) =>
      r.external === form.external &&
      r.type === form.type &&
      r.target === target &&
      (!form.external || r.targetType === form.targetType),
  );
});
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Relations"
        description="Describe how the resources in this collection connect to each other and to work published elsewhere."
      >
        <template #links>
          <UButton
            v-if="agentChangeCount || showAgentOnly"
            color="neutral"
            :variant="showAgentOnly ? 'subtle' : 'outline'"
            icon="i-lucide-bot"
            size="lg"
            :aria-pressed="showAgentOnly"
            @click="showAgentOnly = !showAgentOnly"
          >
            Agent changes

            <span class="tabular-nums opacity-60">{{ agentChangeCount }}</span>
          </UButton>

          <UButton
            v-if="!currentCollection?.version?.published"
            color="primary"
            icon="mdi:plus"
            size="lg"
            label="Add relation"
            @click="openAddRelationDrawer()"
          />
        </template>
      </UPageHeader>

      <UPageBody>
        <ProvenanceDraft
          :collectionid="collectionid"
          :revision="allRelations"
          class="mb-6"
        />

        <div>
          <UEmpty
            v-if="showAgentOnly && Object.keys(groupedResources).length === 0"
            icon="i-lucide-bot"
            title="No agent changes"
            description="No relation in this draft was last changed by an agent."
            variant="naked"
            class="rounded-xl border border-dashed border-(--ui-border) py-12"
            :actions="[
              {
                label: 'Show all relations',
                onClick: () => {
                  showAgentOnly = false;
                },
              },
            ]"
          />

          <UEmpty
            v-else-if="Object.keys(groupedResources).length === 0"
            icon="material-symbols-light:rebase-edit-rounded"
            title="No relations yet"
            description="For example: a dataset in this collection is cited by a paper, or a script is supplemented by a dataset in this collection."
            variant="naked"
            class="rounded-xl border border-dashed border-(--ui-border) py-12"
            :actions="
              currentCollection?.version?.published
                ? []
                : [
                    {
                      icon: 'mdi:plus',
                      label: 'Add relation',
                      onClick: () => openAddRelationDrawer(),
                    },
                  ]
            "
          />

          <div v-else class="flex w-full flex-col gap-6">
            <UCard
              v-for="(gr1, resourceID) in groupedResources"
              :key="resourceID"
              :ui="{ body: 'p-0 sm:p-0', header: 'p-3 sm:px-6' }"
            >
              <template #header>
                <div class="flex items-center justify-between gap-4">
                  <div class="flex min-w-0 items-center gap-3">
                    <div
                      class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--ui-primary)/10"
                    >
                      <UIcon
                        name="i-lucide-file-text"
                        class="size-4.5 text-(--ui-primary)"
                      />
                    </div>

                    <div class="flex min-w-0 flex-col">
                      <div class="flex min-w-0 items-center gap-2">
                        <h2 class="truncate font-semibold">
                          {{ gr1.name }}
                        </h2>

                        <UBadge
                          v-if="gr1.versionLabel"
                          color="neutral"
                          size="sm"
                          variant="subtle"
                        >
                          {{ gr1.versionLabel }}
                        </UBadge>
                      </div>

                      <span class="text-xs text-(--ui-text-muted)">
                        {{ countRelations(gr1.relations) }}
                        {{
                          countRelations(gr1.relations) === 1
                            ? "relation"
                            : "relations"
                        }}
                      </span>
                    </div>
                  </div>

                  <UButton
                    v-if="!currentCollection?.version?.published"
                    icon="i-lucide-plus"
                    color="neutral"
                    variant="outline"
                    size="sm"
                    label="Add"
                    @click="openAddRelationDrawer(resourceID as string)"
                  />
                </div>
              </template>

              <section
                v-for="(gr, name) in gr1.relations"
                :key="name"
                class="border-(--ui-border) not-first:border-t"
              >
                <div
                  class="flex items-center gap-2 border-b border-(--ui-border) bg-(--ui-bg-elevated)/60 px-4 py-2 sm:px-6"
                >
                  <UIcon
                    name="i-lucide-arrow-right"
                    class="size-3.5 text-(--ui-text-dimmed)"
                  />

                  <h3
                    class="text-xs font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                  >
                    {{ getRelationName(name as string) }}
                  </h3>

                  <span class="text-xs text-(--ui-text-dimmed) tabular-nums">
                    {{ gr.length }}
                  </span>
                </div>

                <ul class="divide-y divide-(--ui-border)">
                  <li
                    v-for="relation of gr || []"
                    :key="relation.id"
                    class="flex items-center gap-4 px-4 py-3 transition-colors sm:px-6"
                    :class="
                      relation.action === 'delete'
                        ? 'bg-(--ui-error)/5'
                        : 'hover:bg-(--ui-bg-elevated)/50'
                    "
                  >
                    <div
                      class="flex size-9 shrink-0 items-center justify-center rounded-lg"
                      :class="
                        relation.action === 'delete'
                          ? 'bg-(--ui-error)/10 text-(--ui-error)'
                          : relation.external
                            ? 'bg-(--ui-bg-elevated) text-(--ui-text-muted)'
                            : 'bg-(--ui-primary)/10 text-(--ui-primary)'
                      "
                    >
                      <UIcon
                        :name="getResourceTypeIcon(relation.resourceType)"
                        class="size-4.5"
                      />
                    </div>

                    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div
                        class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
                      >
                        <ULink
                          v-if="
                            relation.external && externalRelationUrl(relation)
                          "
                          :to="externalRelationUrl(relation)"
                          target="_blank"
                          class="inline-flex min-w-0 items-center gap-1 font-medium hover:text-(--ui-primary) hover:underline"
                          :class="{
                            'text-(--ui-text-muted) line-through':
                              relation.action === 'delete',
                          }"
                        >
                          <span class="truncate font-mono text-sm">
                            {{ relation.target }}
                          </span>

                          <UIcon
                            name="i-lucide-external-link"
                            class="size-3.5 shrink-0 text-(--ui-text-dimmed)"
                          />
                        </ULink>

                        <span
                          v-else
                          class="truncate font-medium"
                          :class="{
                            'text-(--ui-text-muted) line-through':
                              relation.action === 'delete',
                          }"
                        >
                          {{
                            (relation.external
                              ? relation.target
                              : relation.targetName) || "Untitled resource"
                          }}
                        </span>

                        <UBadge
                          v-if="
                            !currentCollection?.version?.published &&
                            getRelationStatus(relation.action)
                          "
                          :color="getRelationStatus(relation.action)!.color"
                          variant="subtle"
                          size="sm"
                        >
                          {{ getRelationStatus(relation.action)!.label }}
                        </UBadge>

                        <UTooltip
                          v-if="
                            relation.agentName &&
                            !currentCollection?.version?.published &&
                            getRelationStatus(relation.action)
                          "
                          :text="`Last changed by the agent ${relation.agentName}`"
                        >
                          <UBadge
                            color="neutral"
                            variant="subtle"
                            size="sm"
                            icon="i-lucide-bot"
                            class="max-w-48"
                          >
                            <span class="truncate">
                              {{ relation.agentName }}
                            </span>
                          </UBadge>
                        </UTooltip>
                      </div>

                      <div
                        class="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-(--ui-text-dimmed) *:not-first:before:mr-2 *:not-first:before:content-['·']"
                      >
                        <span
                          v-if="relation.external"
                          class="inline-flex items-center gap-1"
                        >
                          {{
                            relation.targetType
                              ? getIdentifierTypeLabel(relation.targetType)
                              : "External"
                          }}
                          <UBadge
                            v-if="
                              isIdentifierTypeDeprecated(relation.targetType)
                            "
                            color="warning"
                            variant="subtle"
                            size="sm"
                            label="Deprecated"
                          />
                        </span>

                        <span v-else class="inline-flex items-center gap-1">
                          <UIcon name="i-lucide-folder" class="size-3" />
                          In this collection
                        </span>

                        <span v-if="relation.resourceType">
                          {{ getResourceTypeName(relation.resourceType) }}
                        </span>

                        <span v-if="relation.targetVersionLabel">
                          {{ relation.targetVersionLabel }}
                        </span>
                      </div>

                      <DraftChanges
                        v-if="
                          relation.action === 'update' &&
                          relation.changes?.length
                        "
                        :changes="relation.changes"
                      />
                    </div>

                    <div
                      v-if="!currentCollection?.version?.published"
                      class="flex shrink-0 items-center gap-1"
                    >
                      <template v-if="relation.action !== 'delete'">
                        <UTooltip text="Edit relation">
                          <UButton
                            size="sm"
                            color="neutral"
                            variant="ghost"
                            icon="i-lucide-pencil"
                            aria-label="Edit relation"
                            @click="openEditRelationDrawer(relation.id)"
                          />
                        </UTooltip>

                        <UTooltip text="Delete relation">
                          <UButton
                            size="sm"
                            color="error"
                            variant="ghost"
                            icon="i-lucide-trash-2"
                            aria-label="Delete relation"
                            :loading="relationBeingDeleted === relation.id"
                            @click="deleteRelation(relation.id)"
                          />
                        </UTooltip>
                      </template>

                      <UButton
                        v-else
                        size="sm"
                        color="neutral"
                        variant="outline"
                        icon="i-lucide-undo-2"
                        label="Undo"
                        :loading="relationBeingRestored === relation.id"
                        @click="restoreRelation(relation.id)"
                      />
                    </div>
                  </li>
                </ul>
              </section>
            </UCard>
          </div>

          <USlideover
            v-model:open="showRelationDrawer"
            :title="drawerAction === 'Add' ? 'Add a relation' : 'Edit relation'"
            description="Describe how a resource in this collection relates to another resource."
            class="gap-4"
            :ui="{ footer: 'justify-end' }"
          >
            <template #body>
              <UForm
                ref="createForm"
                :validate="validateForm"
                :state="form"
                class="flex flex-col gap-5"
                @submit="saveRelation"
                @error="onError"
              >
                <UFormField label="Resource" name="source">
                  <USelectMenu
                    v-model="form.source"
                    value-key="value"
                    :items="sourceResourceList"
                    :disabled="
                      sourceResourceListLoadingIndicator ||
                      drawerAction === 'Edit'
                    "
                    :loading="sourceResourceListLoadingIndicator"
                    :search-input="{ placeholder: 'Search resources...' }"
                    placeholder="Choose a resource in this collection"
                    class="w-full"
                  >
                    <template #item-trailing="{ item }">
                      <span
                        v-if="item.versionLabel"
                        class="shrink-0 font-mono text-xs text-(--ui-text-muted) tabular-nums"
                      >
                        {{ item.versionLabel }}
                      </span>
                    </template>
                  </USelectMenu>
                </UFormField>

                <UFormField label="Relationship" name="type">
                  <USelectMenu
                    v-model="form.type"
                    value-key="value"
                    :items="relationTypeOptions"
                    :search-input="{ placeholder: 'Search relationships...' }"
                    placeholder="Cites"
                    class="w-full"
                  />
                </UFormField>

                <div class="flex flex-col gap-4">
                  <p class="text-sm font-medium text-(--ui-text)">
                    Related resource
                  </p>

                  <div class="flex flex-col gap-4">
                    <UTabs
                      v-model="targetLocation"
                      :items="targetLocationOptions"
                      :content="false"
                      size="sm"
                      class="w-full"
                    />

                    <p
                      v-if="targetLocked"
                      class="text-sm text-(--ui-text-muted)"
                    >
                      This relation is part of a published version, so its
                      related resource can't change. Delete it and add a new
                      relation instead.
                    </p>

                    <UFormField
                      v-if="!form.external"
                      name="internalTarget"
                      help="The resource type comes from the chosen resource."
                    >
                      <USelectMenu
                        v-model="form.internalTarget"
                        value-key="value"
                        :items="targetResourceOptions"
                        :disabled="
                          targetLocked || targetResourceListLoadingIndicator
                        "
                        :loading="targetResourceListLoadingIndicator"
                        :search-input="{ placeholder: 'Search resources...' }"
                        placeholder="Choose a resource in this collection"
                        class="w-full"
                      >
                        <template #item-trailing="{ item }">
                          <span
                            v-if="item.versionLabel"
                            class="shrink-0 font-mono text-xs text-(--ui-text-muted) tabular-nums"
                          >
                            {{ item.versionLabel }}
                          </span>
                        </template>
                      </USelectMenu>
                    </UFormField>

                    <template v-else>
                      <UFormField
                        name="externalTarget"
                        label="Identifier"
                        help="Paste a DOI, a URL or an identifier from a data repository, database or registry. We'll try to detect its type; if we can't, choose from more than 700."
                      >
                        <UInput
                          v-model="form.externalTarget"
                          type="text"
                          :disabled="targetLocked"
                          :placeholder="
                            selectedIdentifierType?.placeholder ||
                            '10.1234/abc or https://…'
                          "
                          class="w-full font-mono"
                        />
                      </UFormField>

                      <UFormField name="targetType" label="Identifier type">
                        <template v-if="detectedTargetType" #hint>
                          <span class="text-xs text-(--ui-text-muted)">
                            Detected automatically
                          </span>
                        </template>

                        <IdentifierTypeSelect
                          v-model="form.targetType"
                          :disabled="targetLocked"
                          @update:model-value="onTargetTypeChosen"
                        />
                      </UFormField>

                      <UFormField
                        name="resourceType"
                        label="Resource type"
                        help="What kind of resource is it?"
                      >
                        <USelectMenu
                          v-model="form.resourceType"
                          value-key="value"
                          :items="resourceTypeOptions"
                          :icon="
                            form.resourceType
                              ? getResourceTypeIcon(form.resourceType)
                              : undefined
                          "
                          :search-input="{ placeholder: 'Search types...' }"
                          placeholder="Journal Article"
                          class="w-full"
                        />
                      </UFormField>

                      <div
                        v-if="externalTargetPreviewUrl"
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
                          :to="externalTargetPreviewUrl"
                          target="_blank"
                          class="truncate font-mono text-(--ui-primary) hover:underline"
                        >
                          {{ externalTargetDisplayUrl }}
                        </ULink>
                      </div>
                    </template>
                  </div>
                </div>

                <div
                  class="rounded-lg border border-(--ui-border) bg-(--ui-bg-elevated)/50 p-4"
                >
                  <p
                    class="mb-3 text-xs font-medium tracking-wide text-(--ui-text-muted) uppercase"
                  >
                    This relation reads as
                  </p>

                  <div
                    class="flex items-start gap-2.5 rounded-md border border-(--ui-border) bg-(--ui-bg) px-3 py-2"
                  >
                    <UIcon
                      name="i-lucide-file-text"
                      class="mt-0.5 size-4 shrink-0 text-(--ui-text-muted)"
                    />

                    <span
                      :class="
                        relationSentence.source
                          ? 'font-medium text-(--ui-text-highlighted)'
                          : 'text-(--ui-text-dimmed) italic'
                      "
                      class="text-sm break-words"
                    >
                      {{ relationSentence.source || "Select a resource" }}
                    </span>
                  </div>

                  <div class="flex items-center gap-2.5 py-1.5 pl-3.5">
                    <div class="flex flex-col items-center">
                      <div class="h-2 w-px bg-(--ui-border-accented)" />

                      <UIcon
                        name="i-lucide-arrow-down"
                        class="size-3.5 text-(--ui-text-dimmed)"
                      />
                    </div>

                    <span
                      :class="
                        relationSentence.verb
                          ? 'bg-(--ui-primary)/10 text-(--ui-primary)'
                          : 'bg-(--ui-bg-accented) text-(--ui-text-dimmed) italic'
                      "
                      class="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    >
                      {{ relationSentence.verb || "relates to" }}
                    </span>
                  </div>

                  <div
                    class="flex items-start gap-2.5 rounded-md border border-(--ui-border) bg-(--ui-bg) px-3 py-2"
                  >
                    <UIcon
                      name="i-lucide-file-text"
                      class="mt-0.5 size-4 shrink-0 text-(--ui-text-muted)"
                    />

                    <span
                      :class="
                        relationSentence.target
                          ? 'font-medium text-(--ui-text-highlighted)'
                          : 'text-(--ui-text-dimmed) italic'
                      "
                      class="text-sm break-words"
                    >
                      {{
                        relationSentence.target || "Select a related resource"
                      }}
                    </span>
                  </div>
                </div>

                <UAlert
                  v-if="mirrorRelationExists"
                  color="warning"
                  variant="subtle"
                  title="This relation already exists"
                  description="The related resource already has the inverse relation back to this resource. Only one of the two is needed."
                />

                <UAlert
                  v-if="duplicationRelationExists"
                  color="warning"
                  variant="subtle"
                  title="This relation already exists"
                  description="This resource already has the same relationship to the same related resource."
                />
              </UForm>
            </template>

            <template #footer>
              <UButton
                color="primary"
                icon="material-symbols:save-sharp"
                size="lg"
                :loading="savingRelation"
                :disabled="duplicationRelationExists || mirrorRelationExists"
                label="Save relation"
                @click="createForm?.submit()"
              />
            </template>
          </USlideover>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
