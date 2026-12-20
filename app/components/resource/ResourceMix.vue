<script setup lang="ts">
const props = defineProps<{
  /** The resource type of each resource, repeats included */
  types: string[];
}>();

const families = computed(() => {
  const groups = new Map<string, { bar: string; count: number }>();

  for (const type of props.types) {
    const { color, label } = outputFamily(type);
    const group = groups.get(label) ?? { bar: color.bar, count: 0 };

    group.count += 1;
    groups.set(label, group);
  }

  return [...groups]
    .map(([label, group]) => ({ label, ...group }))
    .sort((a, b) => b.count - a.count);
});
</script>

<template>
  <div v-if="families.length" class="flex flex-col gap-3">
    <!-- The list below says the same in words -->
    <div class="flex h-2.5 gap-0.5" aria-hidden="true">
      <span
        v-for="family in families"
        :key="family.label"
        class="min-w-1.5 basis-0 first:rounded-l-full last:rounded-r-full"
        :class="family.bar"
        :style="{ flexGrow: family.count }"
      />
    </div>

    <ul class="text-muted flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
      <li
        v-for="family in families"
        :key="family.label"
        class="flex items-center gap-1.5"
      >
        <span
          class="size-2 shrink-0 rounded-full"
          :class="family.bar"
          aria-hidden="true"
        />
        {{ family.label }}

        <span class="text-highlighted font-medium tabular-nums">
          {{ family.count }}
        </span>
      </li>
    </ul>
  </div>
</template>
