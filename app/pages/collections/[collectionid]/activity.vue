<script setup lang="ts">
definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "list",
});

useSeoMeta({ title: "Activity" });

const route = useRoute();

const { collectionid } = route.params as { collectionid: string };
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Activity"
        description="Who changed what in this collection. Only members of its workspace can see this."
      />

      <UPageBody>
        <div class="flex flex-col gap-10">
          <ProvenanceVersions :collectionid="collectionid" />

          <ActivityFeed :url="`/api/collections/${collectionid}/activity`" />
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
