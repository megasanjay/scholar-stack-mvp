<script setup lang="ts">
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
const items = RESOURCE_TYPE_JSON.map((t) => [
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

    <p v-if="subType && typeLabel" class="text-xs text-(--ui-text-muted)">
      Shared with DataCite as {{ typeLabel }}.
    </p>
  </div>
</template>
