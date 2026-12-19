<script setup lang="ts">
defineProps<{ example: string; icon: string; label: string }>();
</script>

<template>
  <div
    class="border-default bg-default flex h-18 items-center gap-3 rounded-xl border px-4"
  >
    <div
      class="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-[25%]"
    >
      <UIcon :name="icon" class="size-5" />
    </div>

    <div class="text-left whitespace-nowrap">
      <p class="text-highlighted text-sm font-medium">{{ label }}</p>

      <p class="text-muted max-w-64 truncate font-mono text-xs">
        {{ example }}
      </p>
    </div>
  </div>
</template>
