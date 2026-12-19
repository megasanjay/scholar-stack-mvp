<script setup lang="ts">
/** What agents changed in the open draft, for its reviewers */
const props = defineProps<{
  collectionid: string;
  /** Loaded again when this changes, such as after the draft is edited */
  revision?: unknown;
}>();

const { data, refresh } = useFetch<{ provenance: VersionProvenance | null }>(
  `/api/collections/${props.collectionid}/provenance/draft`,
  { lazy: true, server: false },
);

watch(
  () => props.revision,
  () => refresh(),
  { deep: true },
);
</script>

<template>
  <UCard v-if="data?.provenance?.agents.length">
    <template #header>
      <h2 class="font-semibold">Agent changes in this draft</h2>
    </template>

    <ProvenanceSummary :provenance="data.provenance" draft />
  </UCard>
</template>
