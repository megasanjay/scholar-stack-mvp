<script setup lang="ts">
const props = defineProps({
  collectionIdentifier: {
    required: true,
    type: Number,
  },
});

// Placeholder data until a real analytics tool is wired in
const data = computed(() => fakeHourlySeries(props.collectionIdentifier));

const { options, series } = useHourlyBarChart(data, "Views");
</script>

<template>
  <div class="flex flex-col gap-3">
    <div>
      <h3 class="text-base font-semibold text-(--ui-text-highlighted)">
        Collection views
      </h3>

      <p class="text-sm text-(--ui-text-muted)">Last 24 hours · sample data</p>
    </div>

    <ClientOnly>
      <apexchart type="bar" height="220" :options="options" :series="series" />

      <template #fallback>
        <div class="h-[220px]" />
      </template>
    </ClientOnly>
  </div>
</template>
