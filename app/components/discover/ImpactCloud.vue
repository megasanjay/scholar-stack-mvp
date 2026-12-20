<script setup lang="ts">
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

const props = defineProps<{
  collectionId: number;
  resources: {
    identifier: string;
    identifierType: string;
    metadata: IdentifierSummary | null;
    resourceSubType?: string | null;
    resourceType: string;
  }[];
}>();

/** How many resources there are of each type, and of its subtypes */
const outputs = computed(() => {
  const groups = new Map<
    string,
    {
      color: string;
      icon: string;
      subTypes: Map<string, number>;
      total: number;
    }
  >();

  for (const { resourceSubType, resourceType } of props.resources) {
    // Types are stored in either case: Dataset or dataset
    const type = RESOURCE_TYPE_JSON.find(
      ({ value }) => value.toLowerCase() === resourceType.toLowerCase(),
    ) ?? { icon: "lucide:ellipsis", label: "Other" };

    const group = groups.get(type.label) ?? {
      color: outputFamily(resourceType).color.text,
      icon: type.icon,
      subTypes: new Map<string, number>(),
      total: 0,
    };

    const subType = isValidResourceSubType(resourceType, resourceSubType)
      ? findResourceSubType(resourceSubType)?.label
      : undefined;

    group.total += 1;

    if (subType) {
      group.subTypes.set(subType, (group.subTypes.get(subType) ?? 0) + 1);
    }

    groups.set(type.label, group);
  }

  return [...groups]
    .map(([label, { color, icon, subTypes, total }]) => ({
      color,
      icon,
      label,
      subTypes: [...subTypes]
        .sort(([, a], [, b]) => b - a)
        .map(([subType, count]) => ({ count, label: subType })),
      total,
    }))
    .sort((a, b) => b.total - a.total);
});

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
  { icon: "i-lucide-quote", label: "citations", max: 100, min: 2 },
  { icon: "i-lucide-lightbulb", label: "patents", max: 10, min: 2 },
  {
    icon: METRIC_ICONS.grants,
    label: IDENTIFIER_METRICS.grants.other,
    max: 10,
    min: 2,
  },
  { icon: METRIC_ICONS.views, label: "views", max: 4200, min: 300 },
  { icon: METRIC_ICONS.downloads, label: "downloads", max: 900, min: 69 },
  { icon: METRIC_ICONS.dependents, label: "dependents", max: 40, min: 2 },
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
    <template v-if="outputs.length">
      <h3 class="text-sm font-semibold text-(--ui-text-highlighted)">
        Outputs by type
      </h3>

      <ResourceMix
        :types="resources.map(({ resourceType }) => resourceType)"
        class="mb-2"
      />

      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <UCard v-for="item in outputs" :key="item.label"
          ><dl>
            <dt
              class="flex items-center gap-2 text-sm font-medium text-(--ui-text-muted)"
            >
              <UIcon :name="item.icon" class="size-4" :class="item.color" />

              {{ item.label }}
            </dt>

            <dd
              class="mt-2 text-3xl font-semibold text-(--ui-text-highlighted) tabular-nums"
            >
              {{ item.total.toLocaleString("en-US") }}
            </dd>

            <dd
              v-if="item.subTypes.length"
              class="mt-3 border-t border-(--ui-border) pt-3"
            >
              <ul class="flex flex-col gap-1.5 text-xs text-(--ui-text-muted)">
                <li
                  v-for="subType in item.subTypes"
                  :key="subType.label"
                  class="flex items-baseline justify-between gap-3"
                >
                  <span class="min-w-0">{{ subType.label }}</span>

                  <span
                    class="font-medium text-(--ui-text-highlighted) tabular-nums"
                  >
                    {{ subType.count.toLocaleString("en-US") }}
                  </span>
                </li>
              </ul>
            </dd>
          </dl></UCard
        >
      </div>

      <h3 class="mt-2 text-sm font-semibold text-(--ui-text-highlighted)">
        Use and reach
      </h3>
    </template>

    <UAlert
      v-if="!impact.length"
      color="neutral"
      variant="subtle"
      icon="i-lucide-chart-no-axes-column"
      title="No impact numbers yet"
      description="Citations and other counts appear here once they are found for this collection's resources. Cards marked mock are sample data."
    />

    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <UCard v-for="item in impact" :key="item.metric"
        ><dl>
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
        </dl></UCard
      >

      <UCard v-for="item in mockImpact" :key="`mock-${item.label}`"
        ><dl>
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
        </dl></UCard
      >
    </div>
  </div>
</template>
