<script setup lang="ts">
const props = defineProps<{
  /** Clicks on the resource's link, counted by this site */
  clicks: number;
  metadata: IdentifierSummary | null;
  resourceId: string;
  resourceType: string;
}>();

/** What the identifier's sources counted, leaving out zeros */
const metrics = computed(() => {
  const badges = (Object.keys(IDENTIFIER_METRICS) as IdentifierMetricName[])
    .map((metric) => ({
      icon: METRIC_ICONS[metric],
      key: metric as string,
      label: formatIdentifierMetric(
        metric,
        props.metadata?.metrics[metric] ?? 0,
      ),
      value: props.metadata?.metrics[metric] ?? 0,
    }))
    .filter(({ value }) => value > 0);

  if (props.clicks > 0) {
    badges.push({
      icon: "i-lucide-mouse-pointer-click",
      key: "clicks",
      label: `${props.clicks.toLocaleString("en-US")} ${props.clicks === 1 ? "click" : "clicks"}`,
      value: props.clicks,
    });
  }

  return badges;
});

// Sample numbers, shown next to the real ones until those cover enough types
const MOCK_METRICS = [
  {
    icon: "i-lucide-quote",
    label: "citations",
    max: 13,
    min: 3,
    types: ["dataset", "journalArticle", "software"],
  },
  {
    icon: "i-lucide-download",
    label: "downloads",
    max: 420,
    min: 69,
    types: ["dataset", "software"],
  },
  {
    icon: "i-lucide-star",
    label: "stars",
    max: 23,
    min: 2,
    types: ["software"],
  },
  {
    icon: "i-lucide-eye",
    label: "views",
    max: 45,
    min: 20,
    types: ["poster", "conferencePresentation"],
  },
  {
    icon: "i-lucide-mouse-pointer-click",
    label: "clicks",
    max: 15234,
    min: 545,
    types: ["other", "webPage"],
  },
  {
    icon: "i-lucide-newspaper",
    label: "works",
    max: 15,
    min: 2,
    types: ["person"],
  },
];

const mockMetrics = computed(() =>
  MOCK_METRICS.filter(({ types }) => types.includes(props.resourceType)).map(
    ({ icon, label, max, min }) => ({
      icon,
      key: label,
      label: `${mockNumber(`${props.resourceId}:${label}`, min, max).toLocaleString("en-US")} ${label}`,
    }),
  ),
);
</script>

<template>
  <div
    v-if="metrics.length || mockMetrics.length"
    class="flex flex-wrap items-center gap-1.5"
  >
    <UBadge
      v-for="item in metrics"
      :key="item.key"
      color="neutral"
      variant="soft"
      size="sm"
      :icon="item.icon"
    >
      {{ item.label }}
    </UBadge>

    <UBadge
      v-for="item in mockMetrics"
      :key="`mock-${item.key}`"
      color="neutral"
      variant="outline"
      size="sm"
      :icon="item.icon"
    >
      {{ item.label }}

      <UBadge color="warning" variant="subtle" size="xs">mock</UBadge>
    </UBadge>
  </div>
</template>
