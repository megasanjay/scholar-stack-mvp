<script setup lang="ts">
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";
import LICENSE_JSON from "@/assets/json/license.json";

interface FacetOption {
  value: string;
  count: number;
  label?: string;
}

const props = defineProps<{
  facets: {
    keywords: FacetOption[];
    licenses: FacetOption[];
    orgs: FacetOption[];
    types: FacetOption[];
  };
  selected: {
    keyword: string[];
    license: string[];
    org: string[];
    type: string[];
  };
}>();

const emit = defineEmits<{
  toggle: [filter: "keyword" | "license" | "org" | "type", value: string];
}>();

const typeLabel = (value: string) =>
  COLLECTION_TYPE_JSON.find((option) => option.value === value) ?? {
    icon: "bi:collection-fill",
    label: value,
  };

const licenseLabel = (value: string) =>
  LICENSE_JSON.find((option) => option.value === value)?.label ?? value;

// Keep selected options listed even when the current results don't count them
const withSelected = (
  options: FacetOption[],
  selected: string[],
  isSame = (a: string, b: string) => a === b,
): FacetOption[] => [
  ...options,
  ...selected
    .filter((value) => !options.some((option) => isSame(option.value, value)))
    .map((value) => ({ value, count: 0 })),
];

const keywordOptions = computed(() =>
  withSelected(props.facets.keywords, props.selected.keyword, isSameKeyword),
);
const licenseOptions = computed(() =>
  withSelected(props.facets.licenses, props.selected.license),
);
const orgOptions = computed(() =>
  withSelected(props.facets.orgs, props.selected.org),
);
const typeOptions = computed(() =>
  withSelected(props.facets.types, props.selected.type),
);

const KEYWORD_PREVIEW = 8;

const showAllKeywords = ref(false);

// Selected keywords always stay in the short list
const visibleKeywords = computed(() => {
  if (showAllKeywords.value) return keywordOptions.value;

  const top = keywordOptions.value.slice(0, KEYWORD_PREVIEW);
  const hiddenSelected = keywordOptions.value
    .slice(KEYWORD_PREVIEW)
    .filter((option) => includesKeyword(props.selected.keyword, option.value));

  return [...top, ...hiddenSelected];
});
</script>

<template>
  <div class="flex flex-col gap-6">
    <fieldset v-if="typeOptions.length" class="flex min-w-0 flex-col gap-2">
      <legend class="mb-2 text-sm font-semibold text-(--ui-text-highlighted)">
        Collection type
      </legend>

      <div
        v-for="option in typeOptions"
        :key="option.value"
        class="flex items-center justify-between gap-2"
      >
        <UCheckbox
          :model-value="selected.type.includes(option.value)"
          @update:model-value="emit('toggle', 'type', option.value)"
        >
          <template #label>
            <span class="flex items-center gap-1.5">
              <UIcon
                :name="typeLabel(option.value).icon"
                class="size-3.5"
                :class="collectionTypeColor(option.value).text"
              />
              {{ typeLabel(option.value).label }}
            </span>
          </template>
        </UCheckbox>

        <span class="text-xs text-(--ui-text-muted) tabular-nums">
          {{ option.count }}
        </span>
      </div>
    </fieldset>

    <fieldset v-if="orgOptions.length" class="flex min-w-0 flex-col gap-2">
      <legend class="mb-2 text-sm font-semibold text-(--ui-text-highlighted)">
        Organization
      </legend>

      <div
        v-for="option in orgOptions"
        :key="option.value"
        class="flex items-center justify-between gap-2"
      >
        <UCheckbox
          :model-value="selected.org.includes(option.value)"
          :label="option.label || `@${option.value}`"
          :ui="{ label: 'line-clamp-1' }"
          @update:model-value="emit('toggle', 'org', option.value)"
        />

        <span class="text-xs text-(--ui-text-muted) tabular-nums">
          {{ option.count }}
        </span>
      </div>
    </fieldset>

    <fieldset v-if="licenseOptions.length" class="flex min-w-0 flex-col gap-2">
      <legend class="mb-2 text-sm font-semibold text-(--ui-text-highlighted)">
        License
      </legend>

      <div
        v-for="option in licenseOptions"
        :key="option.value"
        class="flex items-center justify-between gap-2"
      >
        <UCheckbox
          :model-value="selected.license.includes(option.value)"
          :label="licenseLabel(option.value)"
          @update:model-value="emit('toggle', 'license', option.value)"
        />

        <span class="text-xs text-(--ui-text-muted) tabular-nums">
          {{ option.count }}
        </span>
      </div>
    </fieldset>

    <fieldset v-if="keywordOptions.length" class="flex min-w-0 flex-col gap-2">
      <legend class="mb-2 text-sm font-semibold text-(--ui-text-highlighted)">
        Keywords
      </legend>

      <div
        v-for="option in visibleKeywords"
        :key="option.value"
        class="flex items-center justify-between gap-2"
      >
        <UCheckbox
          :model-value="includesKeyword(selected.keyword, option.value)"
          :label="option.value"
          :title="option.value"
          :ui="{ root: 'min-w-0', wrapper: 'min-w-0', label: 'truncate' }"
          @update:model-value="emit('toggle', 'keyword', option.value)"
        />

        <span class="shrink-0 text-xs text-(--ui-text-muted) tabular-nums">
          {{ option.count }}
        </span>
      </div>

      <UButton
        v-if="keywordOptions.length > KEYWORD_PREVIEW"
        size="xs"
        color="neutral"
        variant="link"
        class="self-start px-0"
        :trailing-icon="
          showAllKeywords ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'
        "
        :label="
          showAllKeywords
            ? 'Show less'
            : `Show ${keywordOptions.length - KEYWORD_PREVIEW} more`
        "
        @click="showAllKeywords = !showAllKeywords"
      />
    </fieldset>
  </div>
</template>
