<script setup lang="ts">
defineProps<{
  example: string;
  icon: string;
  label: string;
  /** What the identifiers usually point to, which sets the color */
  resourceType?: string | null;
}>();
</script>

<template>
  <div
    class="border-default bg-default flex h-18 items-center gap-3 rounded-xl border px-4"
  >
    <IconTile
      :icon="icon"
      :color="outputFamily(resourceType).color.tile"
      size="md"
    />

    <div class="text-left whitespace-nowrap">
      <p class="text-highlighted text-sm font-medium">{{ label }}</p>

      <p class="text-muted max-w-64 truncate font-mono text-xs">
        {{ example }}
      </p>
    </div>
  </div>
</template>
