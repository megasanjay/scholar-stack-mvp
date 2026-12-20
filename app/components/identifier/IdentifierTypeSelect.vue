<script setup lang="ts">
defineOptions({ inheritAttrs: false });

const model = defineModel<string | undefined>();

const deprecated = computed(() => isIdentifierTypeDeprecated(model.value));

// A hijacked type can't be chosen, but a record that has one still shows it
const options = computed(() =>
  identifierTypeOptions.filter(
    ({ hijacked, value }) => !hijacked || value === model.value,
  ),
);
</script>

<template>
  <div class="flex w-full flex-col gap-1.5">
    <USelectMenu
      v-model="model"
      value-key="value"
      :items="options"
      :search-input="{ placeholder: 'Search 700+ types...' }"
      placeholder="Choose a type"
      class="w-full"
      v-bind="$attrs"
    >
      <template #item-trailing="{ item }">
        <UBadge
          v-if="item.deprecated"
          color="warning"
          variant="subtle"
          size="sm"
          label="Deprecated"
        />
      </template>
    </USelectMenu>

    <p
      v-if="deprecated"
      class="flex items-start gap-1 text-xs text-(--ui-warning)"
    >
      <UIcon name="i-lucide-triangle-alert" class="mt-px size-3.5 shrink-0" />
      identifiers.org has deprecated this type, so its links may not resolve.
    </p>
  </div>
</template>
