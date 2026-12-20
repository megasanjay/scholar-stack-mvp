<script setup lang="ts">
/**
 * A drawing for each step of making a collection. The outputs and relations are
 * the ones in PictureConnected
 */
defineProps<{
  step: "connect" | "gather" | "publish";
}>();

const { dataset, model, paper, software } = exampleOutputs;

// The first output is already in the collection
const gathered = [
  { ...dataset, tilt: undefined },
  { ...paper, tilt: "-rotate-12" },
  { ...software, tilt: "rotate-12" },
];

// Positions are percentages of the drawing
const connected = [
  { ...paper, x: 50, y: 22 },
  { ...dataset, x: 18, y: 78 },
  { ...software, x: 82, y: 78 },
];

const relations = [
  { label: "References", x: 18, y: 78 },
  { label: "Cites", x: 82, y: 78 },
];

// Each version has its own link, and the older one stays as it was
const versions = [
  {
    label: "v1.0",
    value: "v1.0",
    link: "sciconnect.io/view/v42",
    note: "First version",
    outputs: [paper, dataset, software],
  },
  {
    label: "v1.1",
    value: "v1.1",
    added: model,
    link: "sciconnect.io/view/v57",
    note: "1 output added",
    outputs: [paper, dataset, software, model],
  },
];
</script>

<template>
  <div class="h-40 select-none">
    <!-- Gather: loose outputs above their places in a collection -->
    <div
      v-if="step === 'gather'"
      aria-hidden="true"
      class="mx-auto flex h-full max-w-60 flex-col justify-between"
    >
      <div class="grid grid-cols-3 px-2 pt-1">
        <div
          v-for="output in gathered"
          :key="output.icon"
          class="flex flex-col items-center gap-2"
        >
          <template v-if="output.tilt">
            <span
              class="border-accented bg-default rounded-xl border border-dashed p-1.5"
              :class="output.tilt"
            >
              <IconTile :icon="output.icon" :color="output.color" />
            </span>

            <UIcon name="i-lucide-arrow-down" class="text-dimmed size-4" />
          </template>
        </div>
      </div>

      <div
        class="border-default bg-default grid grid-cols-3 rounded-xl border p-2 shadow-sm"
      >
        <div
          v-for="output in gathered"
          :key="output.icon"
          class="flex justify-center"
        >
          <span
            v-if="output.tilt"
            class="border-accented size-11 rounded-xl border border-dashed"
          />

          <span
            v-else
            class="border-default bg-default rounded-xl border p-1.5 shadow-sm"
          >
            <IconTile :icon="output.icon" :color="output.color" />
          </span>
        </div>
      </div>
    </div>

    <!-- Connect: the same outputs, joined by named relations -->
    <div
      v-else-if="step === 'connect'"
      class="relative mx-auto h-full max-w-60"
      aria-hidden="true"
    >
      <svg
        class="text-dimmed absolute inset-0 size-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <line
          v-for="{ label, x, y } in relations"
          :key="label"
          x1="50"
          y1="22"
          :x2="x"
          :y2="y"
          stroke="currentColor"
          stroke-width="1.5"
          vector-effect="non-scaling-stroke"
        />
      </svg>

      <span
        v-for="output in connected"
        :key="output.icon"
        class="border-default bg-default absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border p-1.5 shadow-sm"
        :style="{ left: `${output.x}%`, top: `${output.y}%` }"
      >
        <IconTile :icon="output.icon" :color="output.color" />
      </span>

      <!-- Halfway along each line -->
      <span
        v-for="{ label, x, y } in relations"
        :key="label"
        class="bg-inverted text-inverted absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-1.5 py-0.5 text-[10px] leading-tight font-medium whitespace-nowrap"
        :style="{ left: `${(50 + x) / 2}%`, top: `${(22 + y) / 2}%` }"
      >
        {{ label }}
      </span>
    </div>

    <!-- Publish: two versions to switch between, so it can't be hidden from
      screen readers like the others -->
    <div v-else class="mx-auto flex h-full max-w-60 items-center">
      <UTabs
        :items="versions"
        default-value="v1.1"
        variant="link"
        color="neutral"
        size="xs"
        aria-label="Example versions of a collection"
        class="border-default bg-default w-full gap-0 overflow-hidden rounded-xl border shadow-sm"
      >
        <template #content="{ item }">
          <p class="text-muted px-2.5 pt-2.5 text-xs">{{ item.note }}</p>

          <div class="flex gap-1.5 px-2.5 py-2" aria-hidden="true">
            <IconTile
              v-for="output in item.outputs"
              :key="output.icon"
              :icon="output.icon"
              :color="output.color"
              :class="
                output === item.added && 'ring-2 ring-(--ui-success) ring-inset'
              "
            />
          </div>

          <div
            class="border-default bg-elevated/50 text-muted flex items-center gap-1.5 border-t px-2.5 py-2 text-[10px]"
          >
            <UIcon name="i-lucide-fingerprint" class="size-3.5 shrink-0" />

            <span class="truncate font-mono tracking-tight">{{
              item.link
            }}</span>
          </div>
        </template>
      </UTabs>
    </div>
  </div>
</template>
