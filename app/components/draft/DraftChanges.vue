<script setup lang="ts">
import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";
import RESOURCE_SUB_TYPE_JSON from "@/assets/json/resource-sub-type.json";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

/** What an edited resource or relation was in the last published version */
defineProps<{ changes: DraftFieldChange[] }>();

type Options = { label: string; value: string }[];

const FIELDS: Record<string, { label: string; options?: Options }> = {
  title: { label: "Title" },
  description: { label: "Description" },
  resourceSubType: { label: "Sub type", options: RESOURCE_SUB_TYPE_JSON },
  resourceType: { label: "Resource type", options: RESOURCE_TYPE_JSON },
  target: { label: "Target" },
  type: { label: "Relationship", options: RELATION_TYPE_JSON },
};

const display = (field: string, value: string) =>
  FIELDS[field]?.options?.find((option) => option.value === value)?.label ??
  (value || "None");
</script>

<template>
  <details class="relative z-10 mt-1 text-sm">
    <summary
      class="w-fit cursor-pointer text-xs font-medium text-(--ui-text-muted) hover:text-(--ui-primary)"
    >
      Compare with the published version
    </summary>

    <dl class="mt-2 flex flex-col gap-3">
      <div v-for="change in changes" :key="change.field">
        <dt class="text-xs font-medium text-(--ui-text-muted)">
          {{ FIELDS[change.field]?.label ?? change.field }}
        </dt>

        <dd class="mt-1 grid gap-2 sm:grid-cols-2">
          <div class="rounded-md bg-(--ui-error)/5 px-3 py-2">
            <span class="text-xs text-(--ui-text-dimmed)">Published</span>

            <p class="wrap-anywhere whitespace-pre-line">
              {{ display(change.field, change.before) }}
            </p>
          </div>

          <div class="rounded-md bg-(--ui-success)/5 px-3 py-2">
            <span class="text-xs text-(--ui-text-dimmed)">Draft</span>

            <p class="wrap-anywhere whitespace-pre-line">
              {{ display(change.field, change.after) }}
            </p>
          </div>
        </dd>
      </div>
    </dl>
  </details>
</template>
