<script lang="ts" setup>
const props = defineProps<{
  relations: CatalogRelations;
  resources: ResourceType[];
}>();

// The most relations drawn at once. The layout's time and memory climb steeply
// with the number of edges (a few thousand exhaust the heap), and labels are
// unreadable well before that.
const MAX_GRAPH_RELATIONS = 150;

const isLarge = computed(
  () =>
    props.relations.internal.length + props.relations.external.length >
    MAX_GRAPH_RELATIONS,
);

/** How many relations each resource takes part in */
const relationCounts = computed(() => {
  const counts = new Map<string, number>();
  const add = (id: string) => counts.set(id, (counts.get(id) ?? 0) + 1);

  for (const relation of props.relations.internal) {
    add(relation.sourceId);

    if (relation.targetId !== relation.sourceId) add(relation.targetId);
  }

  for (const relation of props.relations.external) add(relation.sourceId);

  return counts;
});

// Linked resources, most connected first
const resourceOptions = computed(() =>
  props.resources
    .filter((resource) => relationCounts.value.has(resource.id))
    .map((resource) => ({
      count: relationCounts.value.get(resource.id)!,
      label: resource.title || "Untitled resource",
      value: resource.id,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
);

const focusedId = ref(resourceOptions.value[0]?.value);

/** The focused resource's own relations, and the resources they link it to */
const focused = computed(() => {
  const id = focusedId.value;

  const internal = props.relations.internal.filter(
    (relation) => relation.sourceId === id || relation.targetId === id,
  );
  const external = props.relations.external.filter(
    (relation) => relation.sourceId === id,
  );

  const total = internal.length + external.length;
  const shownInternal = internal.slice(0, MAX_GRAPH_RELATIONS);
  const shownExternal = external.slice(
    0,
    MAX_GRAPH_RELATIONS - shownInternal.length,
  );

  const ids = new Set([
    id,
    ...shownInternal.flatMap((relation) => [
      relation.sourceId,
      relation.targetId,
    ]),
  ]);

  return {
    relations: { external: shownExternal, internal: shownInternal },
    resources: props.resources.filter((resource) => ids.has(resource.id)),
    shown: shownInternal.length + shownExternal.length,
    total,
  };
});
</script>

<template>
  <div>
    <div
      v-if="isLarge"
      class="flex flex-col gap-2 border-b border-(--ui-border) px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <p class="text-sm text-(--ui-text-muted)">
        There are too many relations to draw at once. Pick a resource to see
        what it is linked to.

        <span v-if="focused.shown < focused.total">
          Showing {{ focused.shown }} of its {{ focused.total }} relations.
        </span>
      </p>

      <USelectMenu
        v-model="focusedId"
        value-key="value"
        :items="resourceOptions"
        :search-input="{ placeholder: 'Search resources...' }"
        :content="{ align: 'end' }"
        :ui="{
          content:
            'max-h-[min(20rem,var(--reka-combobox-content-available-height,20rem))] sm:w-96',
          item: 'items-center',
          itemLabel: 'line-clamp-2',
          // The check goes before the count, so the counts stay in one column
          itemTrailing: 'flex-row-reverse',
        }"
        aria-label="Resource to show in the graph"
        class="w-full shrink-0 sm:w-80"
      >
        <template #item-trailing="{ item }">
          <span class="text-xs text-(--ui-text-muted) tabular-nums">
            {{ item.count }}
          </span>
        </template>
      </USelectMenu>
    </div>

    <!-- The graph lays itself out in its setup, so keep all of it off the server -->
    <ClientOnly>
      <!-- It does that once, so a new focus needs a new graph -->
      <FlowRelationsGraph
        v-if="isLarge"
        :key="focusedId"
        :relations="focused.relations"
        :resources="focused.resources"
      />

      <FlowRelationsGraph
        v-else
        :relations="relations"
        :resources="resources"
      />

      <template #fallback>
        <div class="h-[70vh] min-h-[480px]" />
      </template>
    </ClientOnly>
  </div>
</template>
