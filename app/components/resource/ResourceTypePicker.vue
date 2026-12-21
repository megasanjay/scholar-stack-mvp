<script setup lang="ts">
import type { SelectMenuItem } from "@nuxt/ui";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";
import RESOURCE_SUB_TYPE_JSON from "@/assets/json/resource-sub-type.json";

/**
 * One picker for the DataCite type and our sub type.
 * Users pick the most specific term that fits; picking a sub type
 * sets its DataCite type too, so the two can never disagree.
 */

const type = defineModel<string>("type", { required: true });
const subType = defineModel<string | undefined>("subType");

const SEPARATOR = ":";

const UNKNOWN_TYPE_ICON = "i-lucide-file-question";

// One group per DataCite type: the type itself, then its sub types.
// parentLabel is not shown (the grouping already says it) but stays
// searchable, so "dataset" also finds every dataset sub type
const typeGroups = RESOURCE_TYPE_JSON.map((t) => [
  {
    icon: t.icon,
    label: t.label,
    value: t.value,
  },
  ...RESOURCE_SUB_TYPE_JSON.filter((s) => s.parentType === t.value).map(
    (s) => ({
      class: "ps-8",
      icon: s.icon,
      keywords: s.keywords ?? "",
      label: s.label,
      parentLabel: t.label,
      value: `${t.value}${SEPARATOR}${s.value}`,
    }),
  ),
]);

// Said here rather than under the field, so it is read while choosing
const items: SelectMenuItem[][] = [
  [{ label: "No exact match? Pick the group.", type: "label" }],
  ...typeGroups,
];

const selected = computed({
  get: () =>
    subType.value ? `${type.value}${SEPARATOR}${subType.value}` : type.value,
  set: (value: string) => {
    const [nextType = "", nextSubType] = value.split(SEPARATOR);

    type.value = nextType;
    subType.value = nextSubType;
  },
});

const selectedIcon = computed(
  () =>
    findResourceSubType(subType.value)?.icon ??
    findResourceType(type.value)?.icon ??
    UNKNOWN_TYPE_ICON,
);

const typeLabel = computed(() => findResourceType(type.value)?.label);

// Some sub types are easy to mistake for something else, like Person for an author
const subTypeHint = computed(() => {
  const found = findResourceSubType(subType.value);

  return found && "hint" in found ? found.hint : undefined;
});
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <USelectMenu
      v-model="selected"
      value-key="value"
      :items="items"
      :icon="selectedIcon"
      :filter-fields="['label', 'parentLabel', 'keywords']"
      :search-input="{ placeholder: 'Search types...' }"
      placeholder="Select a type"
      class="w-full"
      size="lg"
    />

    <p v-if="subTypeHint" class="text-xs text-(--ui-text-muted)">
      {{ subTypeHint }}
    </p>

    <p v-else-if="subType && typeLabel" class="text-xs text-(--ui-text-muted)">
      Listed as {{ typeLabel }} in the DOI record.
    </p>
  </div>
</template>
