<script setup lang="ts">
/** A person's education or positions on their public page */
defineProps<{ entries: CareerEntry[]; title: string }>();

const { $dayjs } = useNuxtApp();

const formatMonth = (value: string) =>
  $dayjs(value).format(
    partialDatePrecision(value) === "year" ? "YYYY" : "MMM YYYY",
  );

const period = ({ endDate, startDate }: CareerEntry) => {
  // Only an end is a single date, such as a graduation
  if (!startDate) return endDate ? formatMonth(endDate) : "";

  const parts = [
    formatMonth(startDate),
    endDate ? formatMonth(endDate) : "Present",
  ];

  // An entry within one year or month reads as just that
  return [...new Set(parts)].join(" – ");
};
</script>

<template>
  <section>
    <h2
      class="mb-3 text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
    >
      {{ title }}
    </h2>

    <ul class="flex flex-col gap-3">
      <li
        v-for="(entry, index) in entries"
        :key="index"
        class="grid gap-x-6 gap-y-0.5 sm:grid-cols-[11rem_minmax(0,1fr)]"
      >
        <span class="text-sm text-(--ui-text-muted) tabular-nums sm:pt-0.5">
          {{ period(entry) }}
        </span>

        <span class="wrap-break-word text-(--ui-text-highlighted)">
          {{ entry.text }}
        </span>
      </li>
    </ul>
  </section>
</template>
