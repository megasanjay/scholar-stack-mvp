<script setup lang="ts">
/** A picture with its icon, title and description, for a list */
defineProps<{
  description: string;
  icon: string;
  /** Put the text above the picture instead of below it */
  textFirst?: boolean;
  title: string;
}>();
</script>

<template>
  <!-- Spread out, so pictures line up when the text above them differs in length -->
  <li class="mx-auto flex w-full max-w-md flex-col justify-between gap-5">
    <slot />

    <div class="flex items-start gap-3" :class="textFirst && 'order-first'">
      <UIcon :name="icon" class="text-primary mt-0.5 size-5 shrink-0" />

      <div>
        <h3 class="text-highlighted font-semibold">{{ title }}</h3>

        <p class="text-muted mt-1 text-sm">{{ description }}</p>
      </div>
    </div>
  </li>
</template>
