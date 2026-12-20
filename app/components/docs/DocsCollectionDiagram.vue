<script setup lang="ts">
// Each relation points from its resource to the next one
const resources = [
  {
    ...exampleOutputs.dataset,
    type: "Dataset",
    home: "In a data repository",
    relation: "IsSupplementTo",
  },
  {
    ...exampleOutputs.paper,
    type: "Paper",
    home: "With a journal",
    relation: "References",
  },
  {
    ...exampleOutputs.software,
    type: "Software",
    home: "On GitHub",
    relation: undefined,
  },
];
</script>

<template>
  <DocsFigure
    caption="Each output stays where it is published. The collection records how they fit together."
  >
    <template #header>
      <div
        class="border-default flex items-center gap-2 border-b px-5 py-3 text-sm"
      >
        <UIcon name="i-lucide-library" class="text-dimmed size-4" />

        <span class="text-highlighted font-semibold">One collection</span>

        <UBadge
          label="Published"
          color="success"
          variant="subtle"
          icon="i-lucide-circle-check"
          class="ml-auto"
        />
      </div>
    </template>

    <ol class="flex flex-col md:flex-row md:items-center">
      <li
        v-for="resource in resources"
        :key="resource.type"
        class="flex flex-col md:flex-row md:items-center"
        :class="{ 'md:flex-1': resource.relation }"
      >
        <div
          class="border-default bg-default flex items-center gap-3 rounded-xl border p-3 shadow-sm md:w-40 md:flex-col md:p-5 md:text-center"
        >
          <IconTile :icon="resource.icon" :color="resource.color" size="md" />

          <div>
            <p class="text-highlighted font-semibold">{{ resource.type }}</p>

            <p class="text-muted text-xs">{{ resource.home }}</p>
          </div>
        </div>

        <DocsArrow
          v-if="resource.relation"
          :label="resource.relation"
          class="py-2 pl-3 md:flex-1 md:px-2 md:pt-0 md:pb-5"
        />
      </li>
    </ol>
  </DocsFigure>
</template>
