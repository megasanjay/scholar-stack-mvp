<script setup lang="ts">
defineProps<{
  caption: string;
}>();
</script>

<template>
  <figure class="border-default overflow-hidden rounded-2xl border">
    <slot name="header" />

    <div
      class="bg-[radial-gradient(var(--ui-border)_1px,transparent_1px)] [background-size:22px_22px] px-5 py-8 md:py-10"
    >
      <slot />
    </div>

    <figcaption
      class="border-default bg-elevated/50 text-muted border-t px-5 py-3 text-sm"
    >
      {{ caption }}
    </figcaption>
  </figure>
</template>
