<script setup lang="ts">
// Uses the same example names and links as the text in the Publishing section
const steps = [
  {
    title: "2026.11.0",
    description: "Fixed",
    icon: "i-lucide-lock",
    links: ["v42"],
  },
  {
    title: "2026.38.0",
    description: "Fixed, and the latest",
    icon: "i-lucide-lock",
    links: ["v58", "c7"],
  },
  {
    title: "Draft",
    description: "Still being edited",
    icon: "i-lucide-pencil",
    isDraft: true,
    links: [],
  },
];
</script>

<template>
  <DocsFigure
    caption="When the draft is published, it gets its own name and v link. v42 and v58 stay as they are, and c7 moves to the new version."
  >
    <ol class="flex flex-col md:flex-row md:items-stretch">
      <li
        v-for="(step, index) in steps"
        :key="step.title"
        class="flex flex-col md:flex-row md:items-center"
        :class="{ 'md:flex-1': index < steps.length - 1 }"
      >
        <div
          class="bg-default flex items-center gap-3 rounded-xl border p-3 md:h-full md:w-48 md:flex-col md:p-5 md:text-center"
          :class="
            step.isDraft
              ? 'border-accented border-dashed'
              : 'border-default shadow-sm'
          "
        >
          <IconTile
            :icon="step.icon"
            :color="
              step.isDraft ? iconColors.neutral.tile : iconColors.emerald.tile
            "
            size="md"
          />

          <div>
            <p class="text-highlighted font-semibold">{{ step.title }}</p>

            <p class="text-muted text-xs">{{ step.description }}</p>
          </div>

          <div v-if="step.links.length" class="ml-auto flex gap-1.5 md:ml-0">
            <UBadge
              v-for="link in step.links"
              :key="link"
              :label="link"
              :color="link.startsWith('c') ? 'success' : 'neutral'"
              variant="subtle"
              class="font-mono"
            />
          </div>
        </div>

        <DocsArrow
          v-if="index < steps.length - 1"
          :dashed="steps[index + 1]?.isDraft"
          class="py-2 pl-3 md:flex-1 md:px-2 md:py-0"
        />
      </li>
    </ol>
  </DocsFigure>
</template>
