<script setup lang="ts">
// Each relation points from its resource to the next one
const resources = [
  {
    type: "Dataset",
    home: "In a data repository",
    icon: "i-lucide-database",
    color: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    relation: "IsSupplementTo",
  },
  {
    type: "Paper",
    home: "With a journal",
    icon: "i-lucide-file-text",
    color: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
    relation: "References",
  },
  {
    type: "Software",
    home: "On GitHub",
    icon: "i-lucide-code",
    color: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
];
</script>

<template>
  <figure class="border-default overflow-hidden rounded-2xl border">
    <div
      class="border-default flex items-center gap-2 border-b px-5 py-3 text-sm"
    >
      <UIcon name="i-lucide-library" class="text-dimmed size-4" />

      <span class="text-highlighted font-semibold">One collection</span>

      <UBadge
        label="Version 1"
        color="success"
        variant="subtle"
        icon="i-lucide-circle-check"
        class="ml-auto"
      />
    </div>

    <div
      class="bg-[radial-gradient(var(--ui-border)_1px,transparent_1px)] [background-size:22px_22px] px-5 py-8 sm:py-12"
    >
      <ol class="flex flex-col sm:flex-row sm:items-center">
        <li
          v-for="resource in resources"
          :key="resource.type"
          class="flex flex-col sm:flex-row sm:items-center"
          :class="{ 'sm:flex-1': resource.relation }"
        >
          <div
            class="border-default bg-default flex items-center gap-3 rounded-xl border p-3 shadow-sm sm:w-44 sm:flex-col sm:p-5 sm:text-center"
          >
            <div
              class="flex size-10 shrink-0 items-center justify-center rounded-[25%]"
              :class="resource.color"
            >
              <UIcon :name="resource.icon" class="size-5" />
            </div>

            <div>
              <p class="text-highlighted font-semibold">{{ resource.type }}</p>

              <p class="text-muted text-xs">{{ resource.home }}</p>
            </div>
          </div>

          <div
            v-if="resource.relation"
            class="flex items-center gap-2 py-2 pl-5 sm:flex-1 sm:flex-col sm:gap-1 sm:px-2 sm:py-0 sm:pb-5"
          >
            <span
              class="text-muted bg-default order-last px-1 font-mono text-xs sm:order-first"
            >
              {{ resource.relation }}
            </span>

            <UIcon
              name="i-lucide-arrow-down"
              class="text-dimmed size-5 sm:hidden"
            />

            <div class="hidden w-full items-center sm:flex" aria-hidden="true">
              <span class="bg-inverted/40 h-px flex-1" />

              <UIcon
                name="i-lucide-chevron-right"
                class="text-dimmed -ml-2.5 size-4"
              />
            </div>
          </div>
        </li>
      </ol>
    </div>

    <figcaption
      class="border-default bg-elevated/50 text-muted border-t px-5 py-3 text-sm"
    >
      Each output stays where it is published. The collection records how they
      fit together.
    </figcaption>
  </figure>
</template>
