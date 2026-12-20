<script setup lang="ts">
const parts = [
  {
    text: "2026",
    title: "Year",
    description: "Published in 2026",
    color: iconColors.indigo.tile,
  },
  {
    text: "38",
    title: "Week of the year",
    description: "Week 38, in mid-September",
    color: iconColors.teal.tile,
  },
  {
    text: "0",
    title: "Counter",
    description: "The first one that week",
    color: iconColors.red.tile,
  },
];
</script>

<template>
  <DocsFigure
    caption="To tell which of two versions is newer, compare the year, then the week, then the counter. 2026.11.0 is newer than 2026.9.0."
  >
    <ol class="mx-auto flex max-w-2xl justify-center">
      <li
        v-for="(part, index) in parts"
        :key="part.title"
        class="flex flex-1 flex-col items-center text-center"
      >
        <div class="relative flex w-full justify-center">
          <span
            class="rounded-xl px-3 py-2 font-mono text-2xl font-bold sm:px-5 sm:text-4xl"
            :class="part.color"
          >
            {{ part.text }}
          </span>

          <!-- Sits halfway to the next part -->
          <span
            v-if="index < parts.length - 1"
            class="text-dimmed absolute right-0 bottom-1 translate-x-1/2 font-mono text-2xl font-bold sm:text-4xl"
          >
            .
          </span>
        </div>

        <p class="text-highlighted mt-3 text-sm font-semibold">
          {{ part.title }}
        </p>

        <p class="text-muted px-1 text-xs">{{ part.description }}</p>
      </li>
    </ol>
  </DocsFigure>
</template>
