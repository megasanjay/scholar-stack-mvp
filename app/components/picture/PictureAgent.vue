<script setup lang="ts">
/**
 * What an agent can do in a draft. Only show what dev/mermaid/17-agent-access.md
 * allows: agents edit drafts, and a person publishes
 */
defineProps<{
  task: "connect" | "gather" | "review";
}>();

const { dataset, model, paper, software } = exampleOutputs;

const found = [
  { ...dataset, name: "Reef survey records" },
  { ...software, name: "Image analysis code" },
];

// Not the paper's relations from higher up the page, so this shows something new
const relations = [
  { from: dataset, label: "Is supplement to", to: paper },
  { from: model, label: "Is derived from", to: dataset },
  { from: software, label: "Is source of", to: model },
];

const draft = [
  { ...paper, agent: false, name: "Coral recovery" },
  { ...dataset, agent: true, name: "Reef survey records" },
  { ...software, agent: true, name: "Image analysis code" },
];
</script>

<template>
  <div
    class="border-default bg-default flex flex-col overflow-hidden rounded-2xl border text-left shadow-sm select-none"
    :class="task !== 'gather' && 'justify-center p-5'"
    aria-hidden="true"
  >
    <!-- Gather: a chat with the agent, in its own window since it isn't part of
      SciConnect -->
    <template v-if="task === 'gather'">
      <div
        class="border-default bg-elevated/50 relative flex items-center justify-center border-b px-4 py-2.5"
      >
        <div class="absolute left-4 flex gap-1.5">
          <span
            v-for="dot in 3"
            :key="dot"
            class="bg-accented size-2.5 rounded-full"
          />
        </div>

        <p class="text-muted text-xs font-medium">Your agent</p>
      </div>

      <!-- The theme's corners are nearly square, so the bubbles set their own -->
      <div class="flex flex-1 flex-col justify-center gap-3 px-4">
        <p
          class="bg-inverted text-inverted ml-auto max-w-[90%] rounded-[16px] rounded-br-[4px] px-3.5 py-2 text-xs"
        >
          Find the data and code for my paper
        </p>

        <div class="flex items-end gap-2">
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-full"
            :class="iconColors.indigo.tile"
          >
            <UIcon name="i-lucide-bot" class="size-4" />
          </span>

          <div
            class="bg-elevated text-default min-w-0 rounded-[16px] rounded-bl-[4px] px-3.5 py-2.5 text-xs"
          >
            <p>I added 2 outputs to your draft:</p>

            <ul class="mt-2 flex flex-col gap-1.5">
              <li
                v-for="output in found"
                :key="output.name"
                class="flex items-center gap-2"
              >
                <IconTile :icon="output.icon" :color="output.color" />

                <span class="text-highlighted min-w-0 truncate font-medium">
                  {{ output.name }}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </template>

    <!-- Connect: relations the agent added between outputs -->
    <ul v-else-if="task === 'connect'" class="flex flex-col gap-4">
      <li
        v-for="{ from, label, to } in relations"
        :key="label"
        class="flex items-center"
      >
        <IconTile :icon="from.icon" :color="from.color" size="md" />

        <span class="border-accented min-w-2 flex-1 border-t border-dashed" />

        <span
          class="border-default text-default flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
        >
          <UIcon
            name="i-lucide-bot"
            class="size-3.5 shrink-0"
            :class="iconColors.indigo.text"
          />
          {{ label }}
        </span>

        <span class="border-accented min-w-2 flex-1 border-t border-dashed" />

        <UIcon
          name="i-lucide-chevron-right"
          class="text-dimmed -ml-2 size-4 shrink-0"
        />

        <IconTile :icon="to.icon" :color="to.color" size="md" />
      </li>
    </ul>

    <!-- Review: the agent's changes are labeled, and a person publishes -->
    <div v-else class="flex flex-col gap-3">
      <div class="flex items-center justify-between gap-2">
        <UBadge label="Draft" color="warning" variant="subtle" size="sm" />

        <!-- Drawn, not a button: there is nothing here to publish -->
        <span
          class="bg-inverted text-inverted flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium"
        >
          <UIcon name="i-lucide-user-check" class="size-3.5 shrink-0" />
          Publish
        </span>
      </div>

      <ul class="border-default divide-default divide-y rounded-lg border">
        <li
          v-for="output in draft"
          :key="output.name"
          class="flex items-center gap-2 px-2.5 py-1.5"
        >
          <IconTile :icon="output.icon" :color="output.color" />

          <span class="text-default min-w-0 flex-1 truncate text-xs">
            {{ output.name }}
          </span>

          <UBadge
            v-if="output.agent"
            label="Agent"
            icon="i-lucide-bot"
            color="neutral"
            variant="subtle"
            size="sm"
            class="shrink-0"
          />
        </li>
      </ul>
    </div>
  </div>
</template>
