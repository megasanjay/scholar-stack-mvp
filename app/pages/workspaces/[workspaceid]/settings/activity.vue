<script setup lang="ts">
definePageMeta({ skeleton: "list" });

const route = useRoute();

const { workspaceid } = route.params as { workspaceid: string };
</script>

<template>
  <section class="flex flex-col gap-4">
    <div class="flex flex-col gap-1">
      <h2 class="text-lg font-semibold">Activity</h2>

      <p class="text-sm text-(--ui-text-muted)">
        Changes to this workspace's people, access, details and which
        collections it holds, and when they are published. Only owners and
        admins can see this. Each collection has its own Activity tab for
        changes inside it.
      </p>
    </div>

    <ActivityFeed :url="`/api/workspaces/${workspaceid}/activity`" />
  </section>
</template>
