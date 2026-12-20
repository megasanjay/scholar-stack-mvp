<script setup lang="ts">
/**
 * Two small groups of connected outputs, one on each side of the closing call
 * to action. The middle stays empty for its text
 */
const { dataset, model, paper, software } = exampleOutputs;

// Positions are percentages of the box
const nodes = [
  { ...paper, x: 7, y: 26 },
  { ...dataset, x: 15, y: 54 },
  { color: iconColors.teal.tile, icon: "i-lucide-image", x: 6, y: 80 },
  {
    color: iconColors.indigo.tile,
    icon: "i-lucide-folder-kanban",
    x: 17,
    y: 86,
  },
  { ...software, x: 93, y: 22 },
  { ...model, x: 85, y: 48 },
  { color: iconColors.amber.tile, icon: "i-lucide-workflow", x: 94, y: 72 },
  { color: iconColors.lime.tile, icon: "i-lucide-test-tube", x: 83, y: 84 },
];

const links = [
  [0, 1],
  [1, 2],
  [1, 3],
  [4, 5],
  [5, 6],
  [5, 7],
].map(([from, to]) => ({ from: nodes[from!]!, to: nodes[to!]! }));
</script>

<template>
  <div aria-hidden="true" class="pointer-events-none">
    <svg
      class="text-dimmed absolute inset-0 size-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <line
        v-for="({ from, to }, index) in links"
        :key="index"
        :x1="from.x"
        :y1="from.y"
        :x2="to.x"
        :y2="to.y"
        stroke="currentColor"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
    </svg>

    <span
      v-for="(node, index) in nodes"
      :key="node.icon + index"
      class="absolute -translate-1/2"
      :style="{ left: `${node.x}%`, top: `${node.y}%` }"
    >
      <!-- Each tile bobs on its own beat. The lines end under the tile, so
        they stay joined -->
      <span
        class="float border-default bg-default block rounded-xl border p-1.5 shadow-sm"
        :style="{ animationDelay: `${index * -0.9}s` }"
      >
        <IconTile :icon="node.icon" :color="node.color" size="md" />
      </span>
    </span>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .float {
    animation: float 6s ease-in-out infinite alternate;
  }
}

@keyframes float {
  from {
    transform: translateY(-3px);
  }

  to {
    transform: translateY(3px);
  }
}
</style>
