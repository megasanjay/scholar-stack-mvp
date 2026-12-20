<script setup lang="ts">
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

const props = defineProps({
  canEdit: {
    default: false,
    type: Boolean,
  },
  collectionid: {
    required: true,
    type: String,
  },
  resource: {
    required: true,
    type: Object as PropType<ResourceType>,
  },
  showType: {
    default: true,
    type: Boolean,
  },
});

const resourceType = computed(
  () =>
    RESOURCE_TYPE_JSON.find(
      (type) => type.value === props.resource.resourceType,
    ) ?? {
      icon: "mdi:file-question",
      label: "Unknown",
      value: "unknown",
    },
);

const emit = defineEmits<{ restored: [] }>();

const toast = useToast();

const isDeleted = computed(() => props.resource.action === "delete");

const restoreLoading = ref(false);

const restoreResource = async () => {
  restoreLoading.value = true;

  try {
    await $fetch(
      `/api/collections/${props.collectionid}/resources/${props.resource.id}`,
      { method: "PATCH" },
    );

    toast.add({
      title: "Resource restored",
      color: "success",
      description: "The resource will stay in the next version",
      icon: "i-lucide-circle-check",
    });

    emit("restored");
  } catch (error) {
    console.error(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't restore the resource",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    restoreLoading.value = false;
  }
};

const detailPath = computed(
  () => `/collections/${props.collectionid}/resources/${props.resource.id}`,
);

const identifierUrl = computed(() => {
  const { identifier, identifierType } = props.resource;

  return identifier && identifierType
    ? identifierLink(identifierType, identifier)
    : undefined;
});

const status = computed(() => {
  switch (props.resource.action) {
    case "create":
      return { color: "success" as const, label: "New" };
    case "update":
      return { color: "info" as const, label: "Updated" };
    case "delete":
      return { color: "error" as const, label: "Marked for deletion" };
    default:
      return null;
  }
});

const identifierWarning = computed(() => {
  const { agentName, action, identifierCheck } = props.resource;

  switch (identifierCheck?.status) {
    case "notFound":
      return {
        color: "warning" as const,
        label: "Identifier not found",
        text: "Nothing was found at its source. It may not be available yet. You can still publish.",
      };
    case "titleDiffers":
      return {
        color: "warning" as const,
        label: "Title differs",
        text: `Registered as "${identifierCheck.registeredTitle}"`,
      };
    case "unchecked":
      // People know what they added; an agent may have made it up
      return agentName && action === "create"
        ? {
            color: "neutral" as const,
            label: "Identifier not checked",
            text: "It hasn't been looked up at its source. Open the link to check it.",
          }
        : null;
    default:
      return null;
  }
});
</script>

<template>
  <div
    class="group relative flex items-start gap-4 px-4 py-4 transition-colors sm:px-6"
    :class="
      isDeleted
        ? 'bg-(--ui-error)/5'
        : 'focus-within:bg-(--ui-bg-elevated)/50 hover:bg-(--ui-bg-elevated)/50'
    "
  >
    <IconTile
      :icon="resourceType.icon"
      :color="
        isDeleted
          ? 'bg-(--ui-error)/10 text-(--ui-error)'
          : outputFamily(resource.resourceType).color.tile
      "
      size="md"
    />

    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span
          v-if="isDeleted"
          class="truncate font-medium text-(--ui-text-muted) line-through"
        >
          {{ resource.title || "Untitled resource" }}
        </span>

        <!-- Stretched link: the ::after covers the whole row -->
        <NuxtLink
          v-else
          :to="detailPath"
          class="truncate font-medium transition-colors group-hover:text-(--ui-primary) after:absolute after:inset-0 focus:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--ui-primary)"
          :class="{ 'text-(--ui-text-muted) italic': !resource.title }"
        >
          {{ resource.title || "Untitled resource" }}
        </NuxtLink>

        <UBadge v-if="status" :color="status.color" variant="subtle" size="sm">
          {{ status.label }}
        </UBadge>

        <UTooltip
          v-if="status && resource.agentName"
          :text="`Last changed by the agent ${resource.agentName}`"
        >
          <UBadge
            color="neutral"
            variant="subtle"
            size="sm"
            icon="i-lucide-bot"
            class="relative z-10 max-w-48"
          >
            <span class="truncate">
              <span class="sr-only">Last changed by the agent </span
              >{{ resource.agentName }}</span
            >
          </UBadge>
        </UTooltip>

        <UTooltip v-if="identifierWarning" :text="identifierWarning.text">
          <UBadge
            :color="identifierWarning.color"
            variant="subtle"
            size="sm"
            icon="i-lucide-fingerprint"
            class="relative z-10"
          >
            {{ identifierWarning.label }}
            <span class="sr-only">: {{ identifierWarning.text }}</span>
          </UBadge>
        </UTooltip>

        <UBadge
          v-if="resource.filledIn === false"
          color="warning"
          variant="subtle"
          size="sm"
          icon="i-lucide-triangle-alert"
        >
          Needs details
        </UBadge>
      </div>

      <p
        v-if="resource.description"
        class="line-clamp-2 text-sm text-(--ui-text-muted)"
      >
        {{ resource.description }}
      </p>

      <div
        class="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-(--ui-text-dimmed) *:not-first:before:mr-2 *:not-first:before:content-['·']"
      >
        <span v-if="showType">{{ resourceType.label }}</span>

        <span v-if="resource.versionLabel">{{ resource.versionLabel }}</span>

        <span v-if="identifierUrl" class="min-w-0 truncate">
          <ULink
            :to="identifierUrl"
            target="_blank"
            class="relative z-10 text-(--ui-text-dimmed) hover:text-(--ui-primary) hover:underline"
          >
            {{ resource.identifier }}
          </ULink>
        </span>

        <span v-else-if="resource.identifier" class="min-w-0 truncate">
          {{ resource.identifier }}
        </span>

        <UTooltip :text="displayLongDate(resource.updated)">
          <span class="relative z-10">
            {{ displayDateDifference(resource.updated) }} ago
          </span>
        </UTooltip>
      </div>

      <DraftChanges
        v-if="resource.action === 'update' && resource.changes?.length"
        :changes="resource.changes"
      />
    </div>

    <div class="relative z-10 flex shrink-0 items-center gap-1 self-center">
      <UButton
        v-if="canEdit && !isDeleted"
        size="sm"
        color="neutral"
        variant="ghost"
        icon="i-lucide-pencil"
        :aria-label="`Edit ${resource.title || 'untitled resource'}`"
        :to="`${detailPath}/edit`"
      />

      <UButton
        v-if="canEdit && isDeleted"
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-lucide-undo-2"
        :loading="restoreLoading"
        @click="restoreResource"
      >
        Restore
      </UButton>

      <UIcon
        v-if="!isDeleted"
        name="i-lucide-chevron-right"
        class="size-4 text-(--ui-text-dimmed) transition-transform group-hover:translate-x-0.5"
      />
    </div>
  </div>
</template>
