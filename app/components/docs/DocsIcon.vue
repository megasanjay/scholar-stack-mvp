<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Classes from `docsOutputs` or `docsColors` */
    color: string;
    icon: string;
    size?: "md" | "sm";
  }>(),
  { size: "sm" },
);
</script>

<template>
  <span
    class="flex shrink-0 items-center justify-center rounded-[25%]"
    :class="[color, size === 'md' ? 'size-10' : 'size-8']"
  >
    <UIcon :name="icon" :class="size === 'md' ? 'size-5' : 'size-4'" />
  </span>
</template>
