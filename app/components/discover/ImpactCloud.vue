<script setup lang="ts">
const props = defineProps<{
  collectionId: number;
  resources: {
    identifier: string;
    identifierType: string;
    metadata: IdentifierSummary | null;
  }[];
}>();

/** Totals across the collection, leaving out metrics no resource has */
const impact = computed(() => {
  // Resources can share an identifier, whose numbers should count once
  const summaries = new Map(
    props.resources.map(({ identifier, identifierType, metadata }) => [
      `${identifierType}:${normalizeIdentifier(identifierType, identifier)}`,
      metadata,
    ]),
  );

  return (Object.keys(IDENTIFIER_METRICS) as IdentifierMetricName[])
    .map((metric) => {
      const values = [...summaries.values()]
        .map((metadata) => metadata?.metrics[metric] ?? 0)
        .filter((value) => value > 0);
      const total = values.reduce((sum, value) => sum + value, 0);
      const { one, other } = IDENTIFIER_METRICS[metric];

      return {
        icon: METRIC_ICONS[metric],
        label: total === 1 ? one : other,
        metric,
        sources: values.length,
        total,
      };
    })
    .filter(({ total }) => total > 0);
});

// Sample numbers, shown next to the real ones to see what a collection with
// more sources could look like
const MOCK_IMPACT = [
  { icon: "i-lucide-newspaper", label: "journal articles", max: 5, min: 2 },
  { icon: "i-lucide-quote", label: "citations", max: 100, min: 2 },
  { icon: "i-lucide-lightbulb", label: "patents", max: 10, min: 2 },
  { icon: "i-lucide-landmark", label: "grants", max: 10, min: 2 },
];

const mockImpact = computed(() =>
  MOCK_IMPACT.map(({ icon, label, max, min }) => ({
    icon,
    label,
    total: mockNumber(`${props.collectionId}:${label}`, min, max),
  })),
);
</script>

<template>
  <div class="flex flex-col gap-4">
    <UAlert
      v-if="!impact.length"
      color="neutral"
      variant="subtle"
      icon="i-lucide-chart-no-axes-column"
      title="No impact numbers yet"
      description="Citations and other counts appear here once they are found for this collection's resources. The cards below are sample data."
    />

    <dl class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <UCard v-for="item in impact" :key="item.metric">
        <dt
          class="flex items-center gap-2 text-sm font-medium text-(--ui-text-muted)"
        >
          <UIcon :name="item.icon" class="size-4" />

          <span class="first-letter:uppercase">{{ item.label }}</span>
        </dt>

        <dd
          class="mt-2 text-3xl font-semibold text-(--ui-text-highlighted) tabular-nums"
        >
          {{ item.total.toLocaleString("en-US") }}
        </dd>

        <dd class="mt-1 text-xs text-(--ui-text-muted)">
          From {{ item.sources }}
          {{ item.sources === 1 ? "identifier" : "identifiers" }}
        </dd>
      </UCard>

      <UCard v-for="item in mockImpact" :key="`mock-${item.label}`">
        <dt
          class="flex items-center gap-2 text-sm font-medium text-(--ui-text-muted)"
        >
          <UIcon :name="item.icon" class="size-4" />

          <span class="first-letter:uppercase">{{ item.label }}</span>

          <UBadge color="warning" variant="subtle" size="xs">mock</UBadge>
        </dt>

        <dd
          class="mt-2 text-3xl font-semibold text-(--ui-text-highlighted) tabular-nums"
        >
          {{ item.total.toLocaleString("en-US") }}
        </dd>
      </UCard>
    </dl>
  </div>
</template>
