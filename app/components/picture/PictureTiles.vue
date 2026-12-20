<script setup lang="ts">
/** Three tiles fanned out like cards. Shows outputs unless given others */
withDefaults(
  defineProps<{
    tiles?: { color: string; icon: string }[];
  }>(),
  {
    tiles: () => [
      exampleOutputs.dataset,
      exampleOutputs.paper,
      exampleOutputs.software,
    ],
  },
);

const POSITIONS = [
  "translate-y-1 -rotate-12",
  "z-10 -mx-2",
  "translate-y-1 rotate-12",
];
</script>

<template>
  <div class="flex items-start justify-center py-2" aria-hidden="true">
    <span
      v-for="(tile, index) in tiles"
      :key="index"
      class="border-default bg-default rounded-xl border p-1.5 shadow-sm"
      :class="POSITIONS[index]"
    >
      <IconTile :icon="tile.icon" :color="tile.color" size="md" />
    </span>
  </div>
</template>
