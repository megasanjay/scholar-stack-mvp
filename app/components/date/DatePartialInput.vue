<script setup lang="ts">
/**
 * A date with an optional month and day. The model is "2025", "2025-03",
 * "2025-03-01" or "" when empty. Each part needs the one before it, so clearing
 * the year clears the date. With `monthOnly` there is no day.
 */
const model = defineModel<string>({ required: true });

const { firstYear = 1970, label } = defineProps<{
  /** Earliest year to pick from */
  firstYear?: number;
  /** Names the three controls for screen readers, e.g. "Start date" */
  label: string;
  monthOnly?: boolean;
}>();

// The three controls act as one form field
const {
  ariaAttrs,
  color,
  disabled,
  emitFormBlur,
  emitFormChange,
  highlight,
  id,
} = useFormField({});

const parts = computed(() => {
  const [year = "", month = "", day = ""] = model.value.split("-");

  return { day, month, year };
});

const daysInMonth = (year: string, month: string) =>
  new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();

const pad = (value: number) => String(value).padStart(2, "0");

const YEARS_AHEAD = 10;

/** Newest first, plus the saved year when it's outside the range */
const yearItems = computed(() => {
  const { year } = parts.value;
  const lastYear = new Date().getFullYear() + YEARS_AHEAD;

  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) =>
    String(lastYear - index),
  );

  if (year && !years.includes(year)) {
    years.push(year);
    years.sort((a, b) => Number(b) - Number(a));
  }

  return years;
});

const monthName = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});

const monthItems = Array.from({ length: 12 }, (_, index) => ({
  label: monthName.format(new Date(Date.UTC(2000, index, 1))),
  value: pad(index + 1),
}));

const dayItems = computed(() => {
  const { month, year } = parts.value;

  if (!month) return [];

  return Array.from({ length: daysInMonth(year, month) }, (_, index) => ({
    label: String(index + 1),
    value: pad(index + 1),
  }));
});

const update = (change: Partial<typeof parts.value>) => {
  const { day, month, year } = { ...parts.value, ...change };

  // A day needs a month that has it
  const keepDay = month && day && Number(day) <= daysInMonth(year, month);

  model.value = year
    ? [year, month, keepDay ? day : ""].filter(Boolean).join("-")
    : "";
  emitFormChange();
};
</script>

<template>
  <!-- The clear icons are mouse only, so Delete and Backspace clear too -->
  <!-- One line when there's room, otherwise the year above the month and day -->
  <div class="@container">
    <div
      class="grid grid-cols-2 gap-2"
      :class="monthOnly ? '' : '@sm:grid-cols-[1fr_1.4fr_1fr]'"
    >
      <USelectMenu
        :id="id"
        v-bind="ariaAttrs"
        :model-value="parts.year || null"
        :items="yearItems"
        :search-input="{ placeholder: 'Type a year' }"
        :clear="{ 'aria-label': `Clear ${label.toLowerCase()}` }"
        :color="color"
        :highlight="highlight"
        :disabled="disabled"
        :aria-label="`${label}: year`"
        placeholder="Year"
        class="w-full"
        :class="monthOnly ? '' : 'col-span-2 @sm:col-span-1'"
        :ui="{ content: 'min-w-36' }"
        size="lg"
        @update:model-value="(value) => update({ year: value ?? '' })"
        @keydown.delete="update({ year: '' })"
        @blur="emitFormBlur"
      />

      <USelectMenu
        :model-value="parts.month || null"
        :items="monthItems"
        value-key="value"
        :search-input="false"
        :clear="{ 'aria-label': `Clear ${label.toLowerCase()} month` }"
        :color="color"
        :highlight="highlight"
        :disabled="disabled || !parts.year"
        :aria-label="`${label}: month (optional)`"
        placeholder="Month"
        class="w-full"
        :ui="{ content: 'min-w-36' }"
        size="lg"
        @update:model-value="(value) => update({ month: value ?? '' })"
        @keydown.delete="update({ month: '' })"
      />

      <USelectMenu
        v-if="!monthOnly"
        :model-value="parts.day || null"
        :items="dayItems"
        value-key="value"
        :search-input="false"
        :clear="{ 'aria-label': `Clear ${label.toLowerCase()} day` }"
        :color="color"
        :highlight="highlight"
        :disabled="disabled || !parts.month"
        :aria-label="`${label}: day (optional)`"
        placeholder="Day"
        class="w-full"
        :ui="{ content: 'min-w-36' }"
        size="lg"
        @update:model-value="(value) => update({ day: value ?? '' })"
        @keydown.delete="update({ day: '' })"
      />
    </div>
  </div>
</template>
