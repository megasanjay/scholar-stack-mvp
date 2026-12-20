<script setup lang="ts">
defineProps<{
  dashed?: boolean;
  label?: string;
}>();
</script>

<template>
  <!-- Points down on small screens, where the pictures stack -->
  <div class="flex items-center gap-3 md:flex-col md:items-stretch md:gap-1">
    <UIcon
      name="i-lucide-arrow-down"
      class="text-dimmed mx-2 size-4 shrink-0 md:hidden"
    />

    <code
      v-if="label"
      class="text-highlighted text-xs font-medium md:text-center"
    >
      {{ label }}
    </code>

    <span class="hidden items-center md:flex" aria-hidden="true">
      <span
        class="border-inverted/40 flex-1 border-t"
        :class="{ 'border-dashed': dashed }"
      />

      <UIcon name="i-lucide-chevron-right" class="text-dimmed -ml-2.5 size-4" />
    </span>
  </div>
</template>
