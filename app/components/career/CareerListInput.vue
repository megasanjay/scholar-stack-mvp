<script setup lang="ts">
/** Edits a person's education or positions. Must be inside the settings form */
const entries = defineModel<CareerFormEntry[]>({ required: true });

const { name } = defineProps<{
  /** Text of the add button */
  addLabel: string;
  description: string;
  /** Name of the list in the form's state, so errors show on the right field */
  name: string;
  placeholder: string;
  textLabel: string;
  title: string;
}>();

const add = () => {
  entries.value.push({ endDate: "", startDate: "", text: "" });
};
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3">
      <div class="flex flex-col">
        <span class="text-sm font-medium">{{ title }}</span>

        <span class="text-sm text-(--ui-text-muted)">{{ description }}</span>
      </div>

      <UButton
        color="neutral"
        variant="soft"
        size="sm"
        icon="i-lucide-plus"
        class="shrink-0"
        :disabled="entries.length >= MAX_CAREER_ENTRIES"
        @click="add"
      >
        {{ addLabel }}
      </UButton>
    </div>

    <div
      v-for="(entry, index) in entries"
      :key="index"
      class="flex flex-col gap-4 rounded-lg border border-(--ui-border) p-4"
    >
      <UFormField :label="textLabel" :name="`${name}.${index}.text`" required>
        <UInput
          v-model="entry.text"
          :maxlength="MAX_CAREER_TEXT_LENGTH"
          :placeholder="placeholder"
          class="w-full"
          size="lg"
        />
      </UFormField>

      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField
          label="Start"
          :name="`${name}.${index}.startDate`"
          help="Month is optional."
        >
          <DatePartialInput
            v-model="entry.startDate"
            label="Start"
            :first-year="1930"
            month-only
          />
        </UFormField>

        <UFormField
          label="End"
          :name="`${name}.${index}.endDate`"
          help="Leave empty if ongoing."
        >
          <DatePartialInput
            v-model="entry.endDate"
            label="End"
            :first-year="1930"
            month-only
          />
        </UFormField>
      </div>

      <UButton
        color="error"
        variant="ghost"
        size="xs"
        icon="i-lucide-trash-2"
        class="self-end"
        :aria-label="`Remove ${entry.text || 'this entry'}`"
        @click="entries.splice(index, 1)"
      >
        Remove
      </UButton>
    </div>
  </div>
</template>
