<template>
  <div class="flex items-center justify-center py-2" aria-hidden="true">
    <span class="border-default bg-default rounded-xl border p-1.5 shadow-sm">
      <IconTile v-bind="exampleOutputs.dataset" size="md" />
    </span>

    <span class="border-inverted/40 w-10 border-t border-dashed" />

    <UIcon name="i-lucide-chevron-right" class="text-dimmed -ml-2.5 size-4" />

    <span class="border-default bg-default rounded-xl border p-1.5 shadow-sm">
      <IconTile v-bind="exampleOutputs.paper" size="md" />
    </span>
  </div>
</template>
