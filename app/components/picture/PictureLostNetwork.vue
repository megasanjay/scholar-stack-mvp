<script setup lang="ts">
/**
 * The moving backdrop of the error page: outputs linked to each other, with a
 * few links that lead to something missing. Each cluster sits in a corner, so
 * the middle stays empty for the page's text.
 */
defineProps<{ paused?: boolean }>();

// More outputs, in the colors their types have in real lists
const book = {
  color: outputFamily("Book").color.tile,
  icon: "i-lucide-book-open",
};
const material = {
  color: outputFamily("PhysicalObject").color.tile,
  icon: "i-lucide-test-tube",
};
const study = {
  color: outputFamily("StudyRegistration").color.tile,
  icon: "i-lucide-clipboard-list",
};

// The tiles are centered on x and y, in pixels of a 320 by 260 box. A node
// without an output is a missing one
const clusters = [
  {
    position: "top-10 left-4 2xl:left-20",
    nodes: [
      { output: exampleOutputs.paper, x: 40, y: 110 },
      { output: exampleOutputs.dataset, x: 165, y: 40 },
      { output: exampleOutputs.software, x: 185, y: 200 },
      { x: 290, y: 95 },
    ],
    links: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
    ],
  },
  {
    position: "top-10 right-4 2xl:right-20",
    nodes: [
      { output: material, x: 235, y: 105 },
      { output: book, x: 115, y: 35 },
      { output: exampleOutputs.dataset, x: 285, y: 225 },
      { x: 75, y: 170 },
    ],
    links: [
      [0, 1],
      [0, 2],
      [0, 3],
    ],
  },
  {
    position: "bottom-10 left-4 2xl:left-20",
    nodes: [
      { output: study, x: 40, y: 35 },
      { output: exampleOutputs.paper, x: 150, y: 125 },
      { output: exampleOutputs.model, x: 50, y: 225 },
      { x: 275, y: 210 },
    ],
    links: [
      [0, 1],
      [1, 2],
      [1, 3],
    ],
  },
  {
    position: "bottom-10 right-4 2xl:right-20",
    nodes: [
      { output: exampleOutputs.software, x: 160, y: 125 },
      { output: material, x: 275, y: 40 },
      { output: exampleOutputs.paper, x: 270, y: 220 },
      { x: 40, y: 215 },
    ],
    links: [
      [0, 1],
      [0, 2],
      [1, 2],
      [0, 3],
    ],
  },
].map((cluster) => ({
  ...cluster,
  links: cluster.links.map(([from, to]) => {
    const start = cluster.nodes[from!]!;
    const end = cluster.nodes[to!]!;

    return {
      broken: !end.output,
      d: `M${start.x} ${start.y}L${end.x} ${end.y}`,
    };
  }),
}));
</script>

<template>
  <div aria-hidden="true" :class="{ paused }">
    <div
      v-for="(cluster, c) in clusters"
      :key="c"
      class="drift absolute h-[260px] w-[320px]"
      :class="cluster.position"
      :style="{ animationDelay: `${c * -4}s` }"
    >
      <svg viewBox="0 0 320 260" fill="none" class="absolute inset-0 size-full">
        <template v-for="(link, l) in cluster.links" :key="link.d">
          <path
            :d="link.d"
            stroke="var(--ui-border-accented)"
            stroke-width="1.5"
            :stroke-dasharray="link.broken ? '5 7' : undefined"
          />

          <!-- A light that travels along the link -->
          <path
            v-if="!link.broken"
            :d="link.d"
            pathLength="100"
            class="signal"
            stroke="var(--ui-text-dimmed)"
            stroke-width="2"
            stroke-linecap="round"
            :style="{ animationDelay: `${(c + l * 2) * -1.3}s` }"
          />
        </template>
      </svg>

      <span
        v-for="(node, n) in cluster.nodes"
        :key="n"
        class="bg-default absolute -translate-1/2 rounded-[25%]"
        :style="{ left: `${node.x}px`, top: `${node.y}px` }"
      >
        <IconTile v-if="node.output" v-bind="node.output" size="md" />

        <IconTile
          v-else
          icon="i-lucide-unlink"
          size="md"
          color="missing border border-dashed border-accented text-dimmed"
        />
      </span>
    </div>
  </div>
</template>

<style scoped>
.drift {
  animation: drift 16s linear infinite;
}

.signal {
  stroke-dasharray: 12 120;
  animation: signal 4s linear infinite;
}

.missing {
  animation: missing 3s ease-in-out infinite alternate;
}

.paused :is(.drift, .signal, .missing) {
  animation-play-state: paused;
}

/* A small circle at a steady speed. Moving back and forth looks like stopping
   at each end */
@keyframes drift {
  from {
    transform: rotate(0deg) translateX(10px) rotate(0deg);
  }

  to {
    transform: rotate(360deg) translateX(10px) rotate(-360deg);
  }
}

/* In percent of the link, from pathLength. Starts and ends out of sight under
   the tiles */
@keyframes signal {
  from {
    stroke-dashoffset: 6;
  }

  to {
    stroke-dashoffset: -94;
  }
}

@keyframes missing {
  from {
    opacity: 0.35;
  }

  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .drift,
  .signal,
  .missing {
    animation: none;
  }
}
</style>
