<script setup lang="ts">
// Positions are percentages of each panel. The paper is in the middle once the
// outputs are connected, and the lines run from it
const outputs = [
  { ...exampleOutputs.paper, apart: [24, 30, -14], together: [50, 50] },
  { ...exampleOutputs.dataset, apart: [80, 22, 10], together: [20, 24] },
  { ...exampleOutputs.software, apart: [52, 56, 16], together: [80, 24] },
  { ...exampleOutputs.model, apart: [14, 80, 8], together: [20, 76] },
  {
    color: iconColors.lime.tile,
    icon: "i-lucide-test-tube",
    apart: [84, 78, -12],
    together: [80, 76],
  },
];
</script>

<template>
  <figure
    role="img"
    aria-label="Separate research outputs on one side, and the same outputs connected in a collection on the other"
    class="mx-auto grid w-full max-w-4xl items-center gap-4 md:grid-cols-[1fr_auto_1fr] md:gap-8"
  >
    <div>
      <div class="relative h-56">
        <span
          v-for="{ apart, color, icon } in outputs"
          :key="icon"
          class="border-accented bg-default absolute rounded-xl border border-dashed p-1.5"
          :style="{
            left: `${apart[0]}%`,
            top: `${apart[1]}%`,
            transform: `translate(-50%, -50%) rotate(${apart[2]}deg)`,
          }"
        >
          <IconTile :icon="icon" :color="color" size="md" />
        </span>
      </div>

      <p class="text-muted mt-2 text-center text-sm">On their own</p>
    </div>

    <UIcon
      name="i-lucide-arrow-right"
      class="text-dimmed mx-auto size-6 rotate-90 md:rotate-0"
    />

    <div>
      <div
        class="border-default bg-default relative h-56 rounded-2xl border shadow-sm"
      >
        <svg
          class="text-dimmed absolute inset-0 size-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <line
            v-for="{ icon, together } in outputs.slice(1)"
            :key="icon"
            x1="50"
            y1="50"
            :x2="together[0]"
            :y2="together[1]"
            stroke="currentColor"
            stroke-width="1.5"
            vector-effect="non-scaling-stroke"
          />
        </svg>

        <span
          v-for="{ color, icon, together } in outputs"
          :key="icon"
          class="border-default bg-default absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border p-1.5 shadow-sm"
          :style="{ left: `${together[0]}%`, top: `${together[1]}%` }"
        >
          <IconTile :icon="icon" :color="color" size="md" />
        </span>
      </div>

      <p class="text-highlighted mt-2 text-center text-sm font-medium">
        In a collection
      </p>
    </div>
  </figure>
</template>
