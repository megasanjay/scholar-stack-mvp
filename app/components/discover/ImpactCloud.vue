<script setup lang="ts">
const impact = [
  {
    title: "Journal articles",
    icon: "i-lucide-newspaper",
    value: Math.floor(Math.random() * 5) + 1,
  },
  {
    title: "Citations",
    icon: "i-lucide-quote",
    value: Math.floor(Math.random() * 100) + 1,
  },
  {
    title: "Patents",
    icon: "i-lucide-lightbulb",
    value: Math.floor(Math.random() * 10) + 1,
  },
  {
    title: "Grants",
    icon: "i-lucide-landmark",
    value: Math.floor(Math.random() * 10) + 1,
  },
];
</script>

<template>
  <div class="flex flex-col gap-4">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-flask-conical"
      title="Preview"
      description="Impact tracking is still being built. These numbers are sample data, not real measurements for this collection."
    />

    <dl class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <UCard v-for="item in impact" :key="item.title">
        <dt
          class="flex items-center gap-2 text-sm font-medium text-(--ui-text-muted)"
        >
          <UIcon :name="item.icon" class="size-4" />
          {{ item.title }}
        </dt>

        <dd
          class="mt-2 text-3xl font-semibold text-(--ui-text-highlighted) tabular-nums"
        >
          {{ item.value }}
        </dd>
      </UCard>
    </dl>
  </div>
</template>
