<script setup lang="ts">
const props = defineProps<{ variant: SkeletonVariant }>();

const STATS: Partial<
  Record<SkeletonVariant, { class: string; count: number }>
> = {
  collection: { class: "grid-cols-3", count: 3 },
  resources: { class: "grid-cols-2 lg:grid-cols-4", count: 4 },
  team: { class: "grid-cols-3", count: 3 },
  workspace: { class: "grid-cols-2", count: 2 },
};

const stats = computed(() => STATS[props.variant]);

const hasCards = computed(() =>
  ["workspace", "workspaces"].includes(props.variant),
);

const hasRows = computed(() =>
  ["list", "resources", "team"].includes(props.variant),
);
</script>

<template>
  <!-- Settings: side navigation and a form -->
  <div
    v-if="variant === 'settings'"
    class="flex flex-col gap-8 md:flex-row md:items-start"
  >
    <div class="flex shrink-0 gap-2 md:w-56 md:flex-col">
      <USkeleton v-for="n in 3" :key="n" class="h-8 w-24 md:w-full" />
    </div>

    <SkeletonBody variant="form" class="min-w-0 flex-1" />
  </div>

  <div v-else-if="variant === 'form'" class="flex flex-col gap-6">
    <UCard v-for="n in 2" :key="n">
      <div class="flex flex-col gap-6">
        <div v-for="field in 3" :key="field" class="flex flex-col gap-2">
          <USkeleton class="h-4 w-28" />

          <USkeleton class="h-9 w-full" />
        </div>
      </div>
    </UCard>
  </div>

  <div v-else class="flex flex-col gap-6">
    <div v-if="stats" class="grid gap-4" :class="stats.class">
      <div
        v-for="n in stats.count"
        :key="n"
        class="flex flex-col gap-2 rounded-xl border border-(--ui-border) p-4"
      >
        <USkeleton class="h-3.5 w-20 max-w-full" />

        <USkeleton class="h-7 w-12" />
      </div>
    </div>

    <!-- The personal workspace -->
    <div
      v-if="variant === 'workspaces'"
      class="flex items-center gap-4 rounded-xl border border-(--ui-border) p-6"
    >
      <USkeleton class="size-12 shrink-0 rounded-[25%]" />

      <div class="flex flex-1 flex-col gap-2">
        <USkeleton class="h-6 w-48 max-w-full" />

        <USkeleton class="h-4 w-80 max-w-full" />
      </div>
    </div>

    <div
      v-if="hasCards"
      class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
    >
      <div
        v-for="n in 6"
        :key="n"
        class="flex flex-col gap-4 rounded-xl border border-(--ui-border) p-5"
      >
        <div class="flex items-start justify-between">
          <USkeleton class="size-10 rounded-[25%]" />

          <USkeleton class="h-5 w-16" />
        </div>

        <div class="flex flex-col gap-2">
          <USkeleton class="h-5 w-2/3" />

          <USkeleton class="h-4 w-full" />
        </div>

        <div class="border-t border-(--ui-border) pt-4">
          <USkeleton class="h-4 w-1/2" />
        </div>
      </div>
    </div>

    <div
      v-else-if="hasRows"
      class="divide-y divide-(--ui-border) rounded-xl border border-(--ui-border)"
    >
      <div v-for="n in 5" :key="n" class="flex items-center gap-4 p-4 sm:px-6">
        <USkeleton class="size-10 shrink-0 rounded-lg" />

        <div class="flex flex-1 flex-col gap-2">
          <USkeleton class="h-4 w-1/2" />

          <USkeleton class="h-3.5 w-1/3" />
        </div>
      </div>
    </div>

    <!-- Main column and sidebar -->
    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div class="flex flex-col gap-6 lg:col-span-2">
        <UCard v-for="n in 2" :key="n">
          <template #header>
            <USkeleton class="h-5 w-32" />
          </template>

          <div class="flex flex-col gap-3">
            <USkeleton class="h-4 w-full" />

            <USkeleton class="h-4 w-5/6" />

            <USkeleton class="h-4 w-2/3" />
          </div>
        </UCard>
      </div>

      <UCard class="self-start">
        <template #header>
          <USkeleton class="h-5 w-24" />
        </template>

        <div class="flex flex-col gap-4">
          <div v-for="n in 4" :key="n" class="flex justify-between gap-3">
            <USkeleton class="h-4 w-20" />

            <USkeleton class="h-4 w-24" />
          </div>
        </div>
      </UCard>
    </div>
  </div>
</template>
