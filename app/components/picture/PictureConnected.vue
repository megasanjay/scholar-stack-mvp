<script setup lang="ts">
// Positions are percentages of each panel. The paper is in the middle once the
// outputs are connected
const outputs = {
  paper: {
    ...exampleOutputs.paper,
    apart: [26, 18, -14],
    name: "Coral recovery",
    type: "Article",
    together: [50, 52],
  },
  dataset: {
    ...exampleOutputs.dataset,
    apart: [76, 15, 10],
    name: "Reef survey records",
    type: "Dataset",
    together: [30, 26],
  },
  software: {
    ...exampleOutputs.software,
    apart: [51, 38, 16],
    name: "Image analysis code",
    type: "Software",
    together: [70, 26],
  },
  model: {
    ...exampleOutputs.model,
    apart: [12, 52, 8],
    name: "Coral cover model",
    type: "Model",
    together: [70, 78],
  },
  material: {
    color: iconColors.lime.tile,
    icon: "i-lucide-test-tube",
    apart: [87, 48, -12],
    name: "Coral tissue samples",
    type: "Physical object",
    together: [30, 78],
  },
  image: {
    color: iconColors.teal.tile,
    icon: "i-lucide-image",
    apart: [36, 67, -8],
    name: "Reef photographs",
    type: "Image",
    together: [10, 52],
  },
  workflow: {
    color: iconColors.amber.tile,
    icon: "i-lucide-workflow",
    apart: [67, 78, 12],
    name: "Model training",
    type: "Workflow",
    together: [90, 52],
  },
  project: {
    color: iconColors.indigo.tile,
    icon: "i-lucide-folder-kanban",
    apart: [14, 86, -10],
    name: "Reef recovery study",
    type: "Project",
    together: [50, 15],
  },
};

// Some outputs relate to each other and not only to the paper. Each relation is
// named from both ends, as in app/assets/json/relation-type.json
const relations = [
  ["paper", "dataset", "References", "Is referenced by"],
  ["paper", "software", "Cites", "Is cited by"],
  ["paper", "model", "Describes", "Is described by"],
  ["paper", "material", "Documents", "Is documented by"],
  ["paper", "project", "Is part of", "Has part"],
  ["dataset", "image", "Is derived from", "Is source of"],
  ["workflow", "software", "Requires", "Is required by"],
  ["workflow", "model", "Is source of", "Is derived from"],
] as const;

type OutputKey = keyof typeof outputs;

// Every relation from both ends, so one end is always the active output
const links = relations.flatMap(([from, to, label, inverse]) => [
  { from: from as OutputKey, label: label as string, to: to as OutputKey },
  { from: to as OutputKey, label: inverse as string, to: from as OutputKey },
]);

// The output under the pointer. Both panels show it, so it can be found in each
const active = ref<OutputKey | null>(null);

const activeLinks = computed(() =>
  links.filter(({ from }) => from === active.value),
);

const activeRelation = (key: OutputKey) =>
  activeLinks.value.find(({ to }) => to === key)?.label;

const isFaded = (key: OutputKey) =>
  active.value !== null && key !== active.value && !activeRelation(key);

const panels = [
  { id: "apart", label: "On their own" },
  { id: "together", label: "In a collection" },
] as const;

// On their own, names open towards the middle to stay inside the panel. In the
// collection they open where they cover no related outputs or lines
const namePosition = (id: "apart" | "together", [x = 0, y = 0]: number[]) => {
  if (id === "apart") {
    return [
      x < 35 ? "left-0" : x > 65 ? "right-0" : "left-1/2 -translate-x-1/2",
      y > 60 ? "bottom-full mb-2" : "top-full mt-2",
    ];
  }

  // The middle row opens sideways
  if (y > 40 && y < 60) {
    return [
      "top-1/2 -translate-y-1/2",
      x > 50 ? "right-full mr-2" : "left-full ml-2",
    ];
  }

  return [
    x < 50 ? "right-0" : x > 50 ? "left-0" : "left-1/2 -translate-x-1/2",
    y < 40 ? "bottom-full mb-2" : "top-full mt-2",
  ];
};
</script>

<template>
  <figure
    role="img"
    aria-label="Separate research outputs on one side, and the same outputs connected in a collection on the other"
    class="mx-auto grid w-full max-w-4xl items-center gap-4 md:grid-cols-[1fr_auto_1fr] md:gap-8"
  >
    <template v-for="{ id, label } in panels" :key="id">
      <UIcon
        v-if="id === 'together'"
        name="i-lucide-arrow-right"
        class="text-dimmed mx-auto size-6 rotate-90 md:rotate-0"
      />

      <div>
        <div
          class="relative h-80 rounded-2xl border"
          :class="
            id === 'together'
              ? 'border-default bg-default shadow-sm'
              : 'border-accented border-dashed'
          "
        >
          <svg
            v-if="id === 'together'"
            class="text-dimmed absolute inset-0 size-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <line
              v-for="[from, to] in relations"
              :key="`${from}-${to}`"
              :x1="outputs[from].together[0]"
              :y1="outputs[from].together[1]"
              :x2="outputs[to].together[0]"
              :y2="outputs[to].together[1]"
              class="transition-opacity duration-300"
              :class="active && 'opacity-30'"
              stroke="currentColor"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
            />

            <template v-if="active">
              <!-- Drawn from the active output, so the dashes run outwards -->
              <line
                v-for="{ from, to } in activeLinks"
                :key="`${from}-${to}`"
                :x1="outputs[from].together[0]"
                :y1="outputs[from].together[1]"
                :x2="outputs[to].together[0]"
                :y2="outputs[to].together[1]"
                class="active-line"
                :class="outputs[active].color"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-dasharray="6 6"
                vector-effect="non-scaling-stroke"
              />
            </template>
          </svg>

          <div
            v-for="(output, key) in outputs"
            :key="key"
            class="absolute -translate-x-1/2 -translate-y-1/2"
            :class="active === key && 'z-10'"
            :style="{ left: `${output[id][0]}%`, top: `${output[id][1]}%` }"
            @pointerenter="active = key"
            @pointerleave="active = null"
          >
            <!-- An output on its own straightens up when it is active -->
            <div
              class="bg-default rounded-xl border p-1.5 transition duration-300 ease-out motion-reduce:transition-none"
              :class="[
                id === 'apart'
                  ? 'border-accented border-dashed'
                  : 'border-default shadow-sm',
                active === key && 'shadow-lg',
              ]"
              :style="{
                transform:
                  active === key
                    ? 'scale(1.12)'
                    : `rotate(${id === 'apart' ? output.apart[2] : 0}deg)`,
              }"
            >
              <IconTile
                :icon="output.icon"
                :color="output.color"
                size="md"
                class="transition-opacity duration-300"
                :class="isFaded(key) && 'opacity-30'"
              />
            </div>

            <Transition
              enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
              enter-from-class="scale-90 opacity-0"
              leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
              leave-to-class="scale-90 opacity-0"
            >
              <div
                v-if="active === key"
                class="border-default bg-default pointer-events-none absolute rounded-lg border px-2.5 py-1.5 text-left whitespace-nowrap shadow-lg"
                :class="namePosition(id, output[id])"
              >
                <p class="text-highlighted text-xs font-medium">
                  {{ output.name }}
                </p>

                <p class="text-muted text-[11px]">{{ output.type }}</p>
              </div>
            </Transition>

            <!-- How the active output relates to this one -->
            <Transition
              enter-active-class="transition delay-100 duration-200 ease-out motion-reduce:transition-none"
              enter-from-class="scale-75 opacity-0"
            >
              <span
                v-if="id === 'together' && active && activeRelation(key)"
                class="bg-inverted text-inverted pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full px-1.5 py-0.5 text-[10px] leading-tight font-medium whitespace-nowrap"
                :class="(output.together[1] ?? 0) < 40 ? '-top-2' : '-bottom-2'"
              >
                {{ activeRelation(key) }}
              </span>
            </Transition>
          </div>
        </div>

        <p
          class="mt-2 text-center text-sm"
          :class="
            id === 'together' ? 'text-highlighted font-medium' : 'text-muted'
          "
        >
          {{ label }}
        </p>
      </div>
    </template>
  </figure>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .active-line {
    animation: active-line 0.6s linear infinite;
  }
}

/* One dash and one gap, so the loop has no jump */
@keyframes active-line {
  to {
    stroke-dashoffset: -12;
  }
}
</style>
