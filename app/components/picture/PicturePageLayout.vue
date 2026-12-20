<script setup lang="ts">
/**
 * A small drawing of a collection's public page. Keep it in step with LAYOUTS
 * in app/pages/view/[identifier]/index.vue
 */
defineProps<{
  type: "organization" | "person" | "project";
}>();

const { dataset, model, paper, software } = exampleOutputs;

const projectOutputs = [
  { ...paper, name: "Coral recovery", relation: undefined },
  { ...dataset, name: "Reef survey records", relation: "Supplements" },
  { ...software, name: "Image analysis code", relation: "Is cited by" },
];

const personOutputs = [
  { ...paper, count: 12, label: "Articles" },
  { ...dataset, count: 5, label: "Datasets" },
  { ...software, count: 3, label: "Software" },
];

const organizationOutputs = [
  { ...paper, count: 86 },
  { ...dataset, count: 41 },
  { ...software, count: 17 },
  { ...model, count: 9 },
];

const members = [
  iconColors.pink.tile,
  iconColors.sky.tile,
  iconColors.amber.tile,
  iconColors.violet.tile,
];
</script>

<template>
  <div
    class="border-default bg-default h-64 overflow-hidden rounded-2xl border text-left shadow-sm select-none"
    aria-hidden="true"
  >
    <!-- Project: a citable header above outputs and their relations -->
    <div v-if="type === 'project'" class="flex h-full flex-col gap-4 p-5">
      <div class="flex items-center gap-3">
        <IconTile
          icon="i-lucide-folder-kanban"
          :color="collectionTypeColor(type).tile"
          size="lg"
        />

        <div class="min-w-0 flex-1">
          <p class="text-highlighted truncate text-sm font-semibold">
            Reef recovery study
          </p>

          <div class="bg-accented mt-2 h-1.5 w-2/3 rounded-full" />
        </div>

        <UBadge label="v1.2" color="success" variant="subtle" size="sm" />
      </div>

      <ul class="border-default divide-default divide-y rounded-lg border">
        <li
          v-for="output in projectOutputs"
          :key="output.name"
          class="flex items-center gap-2 px-2.5 py-1.5"
        >
          <IconTile :icon="output.icon" :color="output.color" />

          <span class="text-default min-w-0 flex-1 truncate text-xs">
            {{ output.name }}
          </span>

          <UBadge
            v-if="output.relation"
            :label="output.relation"
            color="neutral"
            variant="outline"
            size="sm"
            class="shrink-0"
          />
        </li>
      </ul>
    </div>

    <!-- Person: a profile beside a body of work -->
    <div
      v-else-if="type === 'person'"
      class="grid h-full grid-cols-[2fr_3fr] gap-5 p-5"
    >
      <div class="border-default flex min-w-0 flex-col gap-3 border-r pr-5">
        <span
          class="flex size-16 items-center justify-center rounded-full"
          :class="collectionTypeColor(type).tile"
        >
          <UIcon name="i-lucide-user" class="size-8" />
        </span>

        <p class="text-highlighted text-sm font-semibold">Reef ecologist</p>

        <div class="text-muted flex items-center gap-1.5 text-xs">
          <UIcon name="i-simple-icons-orcid" class="size-3.5 shrink-0" />
          ORCID
        </div>

        <div class="flex flex-wrap gap-1.5">
          <span class="bg-accented h-3 w-12 rounded" />

          <span class="bg-accented h-3 w-8 rounded" />

          <span class="bg-accented h-3 w-14 rounded" />
        </div>
      </div>

      <div class="flex min-w-0 flex-col gap-3">
        <p class="text-muted text-xs font-medium">Outputs</p>

        <div
          v-for="output in personOutputs"
          :key="output.label"
          class="flex items-center gap-2.5"
        >
          <IconTile :icon="output.icon" :color="output.color" size="md" />

          <div>
            <p class="text-highlighted text-sm font-semibold tabular-nums">
              {{ output.count }}
            </p>

            <p class="text-muted text-xs">{{ output.label }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Organization: what a group has made, and its people -->
    <div v-else class="flex h-full flex-col gap-4 p-5">
      <div class="flex items-center gap-3">
        <IconTile
          icon="i-lucide-building-2"
          :color="collectionTypeColor(type).tile"
          size="lg"
        />

        <div class="min-w-0 flex-1">
          <p class="text-highlighted truncate text-sm font-semibold">
            Marine science institute
          </p>

          <p class="text-muted mt-0.5 flex items-center gap-1.5 text-xs">
            <UIcon name="i-lucide-landmark" class="size-3.5 shrink-0" />
            ROR
          </p>
        </div>
      </div>

      <div
        class="border-default grid grid-cols-4 rounded-lg border px-2 py-2.5"
      >
        <div
          v-for="output in organizationOutputs"
          :key="output.icon"
          class="flex flex-col items-center gap-1"
        >
          <IconTile :icon="output.icon" :color="output.color" />

          <span class="text-highlighted text-xs font-semibold tabular-nums">
            {{ output.count }}
          </span>
        </div>
      </div>

      <div>
        <p class="text-muted mb-2 text-xs font-medium">Members</p>

        <div class="flex items-center -space-x-1.5">
          <!-- The tints are see-through, so each needs a solid backing -->
          <span
            v-for="color in members"
            :key="color"
            class="bg-default ring-default rounded-full ring-2"
          >
            <span
              class="flex size-8 items-center justify-center rounded-full"
              :class="color"
            >
              <UIcon name="i-lucide-user" class="size-4" />
            </span>
          </span>

          <span class="text-muted pl-4 text-xs">+24</span>
        </div>
      </div>
    </div>
  </div>
</template>
