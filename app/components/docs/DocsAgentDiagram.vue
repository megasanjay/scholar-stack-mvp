<script setup lang="ts">
const steps = [
  { who: "You", what: "Give access", icon: "i-lucide-key-round" },
  { who: "Agent", what: "Edits the draft", icon: "i-lucide-bot" },
  { who: "You", what: "Review changes", icon: "i-lucide-eye" },
  { who: "You", what: "Publish", icon: "i-lucide-send" },
];
</script>

<template>
  <DocsFigure
    caption="Agents only work on drafts. Nothing they change is public until a person publishes it."
  >
    <ol class="flex flex-col md:flex-row md:items-center">
      <li
        v-for="(step, index) in steps"
        :key="step.what"
        class="flex flex-col md:flex-row md:items-center"
        :class="{ 'md:flex-1': index < steps.length - 1 }"
      >
        <div
          class="border-default bg-default flex items-center gap-3 rounded-xl border p-3 shadow-sm md:w-36 md:flex-col md:px-3 md:py-5 md:text-center"
        >
          <IconTile
            :icon="step.icon"
            :color="
              step.who === 'Agent'
                ? iconColors.indigo.tile
                : iconColors.emerald.tile
            "
            size="md"
          />

          <div>
            <p class="text-muted text-xs">{{ step.who }}</p>

            <p class="text-highlighted text-sm font-semibold">
              {{ step.what }}
            </p>
          </div>
        </div>

        <DocsArrow
          v-if="index < steps.length - 1"
          class="py-2 pl-3 md:flex-1 md:px-2 md:py-0"
        />
      </li>
    </ol>
  </DocsFigure>
</template>
