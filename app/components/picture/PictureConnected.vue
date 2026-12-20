<script setup lang="ts">
/**
 * The same outputs on their own and in a collection. Everything the picture
 * says is shown at rest, since there is no hover on a phone
 */
const { dataset, model, paper, software } = exampleOutputs;

// Positions are percentages of each panel. `apart` is x, y and a tilt
const outputs = {
  paper: {
    ...paper,
    apart: [26, 24, -10],
    home: "Journal",
    together: [50, 50],
    type: "Paper",
  },
  dataset: {
    ...dataset,
    apart: [73, 19, 8],
    home: "Data repository",
    together: [83, 84],
    type: "Dataset",
  },
  software: {
    ...software,
    apart: [30, 70, 7],
    home: "GitHub",
    together: [17, 84],
    type: "Code",
  },
  model: {
    ...model,
    apart: [74, 63, -8],
    home: "Model hub",
    together: [50, 14],
    type: "Model",
  },
};

type OutputKey = keyof typeof outputs;

// Named as in app/assets/json/relation-type.json. The code is on the left, so
// its relation to the dataset reads from left to right
const relations: { from: OutputKey; label: string; to: OutputKey }[] = [
  { from: "paper", label: "References", to: "dataset" },
  { from: "paper", label: "Cites", to: "software" },
  { from: "paper", label: "Describes", to: "model" },
  { from: "software", label: "Requires", to: "dataset" },
];

// Each relation's name sits halfway along its line
const lines = relations.map(({ from, label, to }) => {
  const [x1 = 0, y1 = 0] = outputs[from].together;
  const [x2 = 0, y2 = 0] = outputs[to].together;

  return {
    key: `${from}-${to}`,
    label,
    left: `${(x1 + x2) / 2}%`,
    top: `${(y1 + y2) / 2}%`,
    x1,
    x2,
    y1,
    y2,
  };
});

// The output under the pointer is raised in both panels, so it can be found in
// each
const active = ref<OutputKey | null>(null);

const panels = [
  { id: "apart", label: "On their own" },
  { id: "together", label: "In a collection" },
] as const;
</script>

<template>
  <figure
    role="img"
    aria-label="A paper in a journal, a dataset in a data repository, code on GitHub and a model in a model hub, each on its own. In a collection, the paper references the dataset, cites the code and describes the model, and the code requires the dataset"
    class="mx-auto grid w-full max-w-4xl items-center gap-4 select-none md:grid-cols-[1fr_auto_1fr] md:gap-8"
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
              v-for="line in lines"
              :key="line.key"
              :x1="line.x1"
              :y1="line.y1"
              :x2="line.x2"
              :y2="line.y2"
              stroke="currentColor"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
            />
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
              <IconTile :icon="output.icon" :color="output.color" size="md" />
            </div>

            <!-- What it is and where it lives -->
            <p
              v-if="id === 'apart'"
              class="absolute top-full left-1/2 mt-2 -translate-x-1/2 text-center leading-tight whitespace-nowrap"
            >
              <span class="text-highlighted block text-xs font-medium">
                {{ output.type }}
              </span>

              <span class="text-muted block text-[11px]">
                {{ output.home }}
              </span>
            </p>
          </div>

          <template v-if="id === 'together'">
            <span
              v-for="line in lines"
              :key="line.key"
              class="bg-inverted text-inverted absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-1.5 py-0.5 text-[10px] leading-tight font-medium whitespace-nowrap"
              :style="{ left: line.left, top: line.top }"
            >
              {{ line.label }}
            </span>
          </template>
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
