<script setup lang="ts">
defineProps<{ metrics: ResourceMetric[] }>();
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5">
    <UBadge
      v-for="item in metrics"
      :key="item.key"
      color="neutral"
      variant="soft"
      size="sm"
      :icon="item.icon"
    >
      {{ item.label }}{{ item.mock ? " (m)" : "" }}
    </UBadge>
  </div>
</template>
