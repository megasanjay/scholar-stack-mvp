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
        <ActivityFeed :url="`/api/collections/${collectionid}/activity`" />
      </UPageBody>
    </UPage>
  </UContainer>
</template>
