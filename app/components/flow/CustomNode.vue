<script lang="ts" setup>
import { Handle, Position } from "@xyflow/vue";

const props = defineProps({
  id: {
    required: true,
    type: String,
  },
  // tint shared by every node of the same resource type
  color: {
    default: "hsl(215, 16%, 47%)",
    type: String,
  },
  // external nodes are resources outside the collection
  external: {
    default: false,
    type: Boolean,
  },
  icon: {
    default: "lucide:file-question",
    type: String,
  },
  identifier: {
    required: true,
    type: String,
  },
  label: {
    required: true,
    type: String,
  },
  // set by useFlowLayout (Bottom/Top for TB, Right/Left for LR)
  sourcePosition: {
    default: Position.Bottom,
    type: String as PropType<Position>,
  },
  targetPosition: {
    default: Position.Top,
    type: String as PropType<Position>,
  },
  typeLabel: {
    default: "",
    type: String,
  },
  versionLabel: {
    required: true,
    type: String,
  },
});

const navigateToResource = () => {
  const i = props.identifier;

  if (props.identifier) {
    const identifierType = i.split(":")[0] ?? "";
    const identifier = i.substring(identifierType.length + 1);

    if (isHijackedIdentifierType(identifierType)) {
      return;
    }

    if (identifierType === "url") {
      if (!isSafeHttpUrl(identifier)) {
        return;
      }

      navigateTo(identifier, {
        external: true,
        open: {
          target: "_blank",
        },
      });
    } else {
      navigateTo(`https://identifiers.org/${identifierType}:${identifier}`, {
        external: true,
        open: {
          target: "_blank",
        },
      });
    }
  }
};
</script>

<template>
  <div
    class="bg-default flex w-[220px] items-start gap-2.5 rounded-md border px-2.5 py-2 shadow-xs transition-shadow hover:shadow-md"
    :class="
      external
        ? 'border-dashed border-(--ui-border-accented)'
        : 'border-(--ui-border)'
    "
    :style="{ borderLeft: `3px solid ${color}` }"
    :title="external ? `${label} (double-click to open)` : label"
    @dblclick="navigateToResource()"
  >
    <!-- v2 attaches edges to handles; without them edges have nothing to connect to -->
    <Handle type="target" :position="targetPosition" class="flow-handle" />

    <span
      class="flex size-7 shrink-0 items-center justify-center rounded"
      :style="{
        color,
        backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
      }"
    >
      <UIcon :name="icon" class="size-4" />
    </span>

    <span class="flex min-w-0 flex-col gap-0.5">
      <span
        class="line-clamp-2 text-[11px] leading-snug font-medium text-(--ui-text-highlighted)"
        :class="{ 'font-mono break-all': external }"
      >
        {{ label }}
      </span>

      <span
        class="flex items-center gap-1 truncate text-[9px] tracking-wide text-(--ui-text-muted) uppercase"
      >
        <span class="truncate">{{ typeLabel }}</span>

        <template v-if="versionLabel">
          <span aria-hidden="true">·</span>

          <span class="normal-case">{{ versionLabel }}</span>
        </template>

        <UIcon
          v-if="external"
          name="lucide:external-link"
          class="size-2.5 shrink-0"
        />
      </span>
    </span>

    <Handle type="source" :position="sourcePosition" class="flow-handle" />
  </div>
</template>

<style scoped>
.flow-handle {
  width: 6px;
  height: 6px;
  min-width: 0;
  min-height: 0;
  border: none;
  background: var(--ui-border-accented);
  opacity: 0;
}
</style>
