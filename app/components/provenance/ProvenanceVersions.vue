<script setup lang="ts">
/** The saved provenance of each published version, for the workspace's members */
const props = defineProps<{ collectionid: string }>();

const { data: versions, error } = await useFetch(
  `/api/collections/${props.collectionid}/provenance`,
);
</script>

<template>
  <UAlert
    v-if="error"
    color="error"
    variant="subtle"
    icon="i-lucide-circle-alert"
    title="We couldn't load the provenance of published versions"
    description="Reload the page to try again."
  />

  <section v-else-if="versions?.length" class="flex flex-col gap-4">
    <div>
      <h2 class="text-lg font-semibold">Published versions</h2>

      <p class="text-sm text-(--ui-text-muted)">
        What agents contributed and who approved it. Kept permanently, and not
        shown publicly.
      </p>
    </div>

    <ul
      class="divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-bg)"
    >
      <li v-for="version in versions" :key="version.id">
        <details class="px-4 py-3 sm:px-6">
          <summary class="cursor-pointer text-sm">
            <span class="font-mono font-medium">{{ version.name }}</span>

            <span v-if="version.publishedOn" class="text-(--ui-text-muted)">
              · {{ displayLongDate(version.publishedOn) }}
            </span>
          </summary>

          <ProvenanceSummary
            v-if="version.provenance"
            :provenance="version.provenance"
            class="mt-3"
          />

          <p v-else class="mt-3 text-sm text-(--ui-text-muted)">
            This version was published before provenance was recorded.
          </p>
        </details>
      </li>
    </ul>
  </section>
</template>
