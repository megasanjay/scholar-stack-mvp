<script setup lang="ts">
const props = defineProps({
  versionIdentifier: {
    required: true,
    type: Number,
  },
});

// Placeholder data until a real analytics tool is wired in.
// Offset the seed so a version doesn't mirror the collection with the same id.
const data = computed(() => fakeHourlySeries(props.versionIdentifier + 7919));

const { options, series } = useHourlyBarChart(data, "Views");
</script>

<template>
  <div class="flex flex-col gap-3">
    <div>
      <h3 class="text-base font-semibold text-(--ui-text-highlighted)">
        Version views
      </h3>

      <p class="text-sm text-(--ui-text-muted)">Last 24 hours · sample data</p>
    </div>

    <ClientOnly>
      <div
        role="img"
        aria-label="Bar chart of hourly version views over the last 24 hours, using sample data"
      >
        <apexchart
          type="bar"
          height="220"
          :options="options"
          :series="series"
        />
      </div>

      <template #fallback>
        <div class="h-[220px]" />
      </template>
    </ClientOnly>
  </div>
</template>
