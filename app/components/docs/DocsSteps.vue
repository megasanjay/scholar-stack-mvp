<script setup lang="ts">
defineProps<{
  steps: { description: string; title: string }[];
}>();
</script>

<template>
  <ol>
    <li
      v-for="(step, index) in steps"
      :key="step.title"
      class="relative flex gap-4 pb-8 last:pb-0"
    >
      <!-- Joins this step to the next -->
      <span
        v-if="index < steps.length - 1"
        class="bg-accented absolute top-10 bottom-1 left-4 w-px -translate-x-1/2"
        aria-hidden="true"
      />

      <span
        class="border-accented text-highlighted bg-default flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold"
        aria-hidden="true"
      >
        {{ index + 1 }}
      </span>

      <div class="pt-1">
        <p class="text-highlighted font-semibold">{{ step.title }}</p>

        <p class="text-muted mt-1 text-sm leading-6">{{ step.description }}</p>
      </div>
    </li>
  </ol>
</template>
