<script setup lang="ts">
import { useClipboard } from "@vueuse/core";

const props = defineProps<{
  code: string;
  icon: string;
  label: string;
}>();

const { copied, copy } = useClipboard({ legacy: true });
</script>

<template>
  <div class="border-default overflow-hidden rounded-xl border">
    <div
      class="border-default bg-elevated/50 flex items-center gap-2 border-b py-1.5 pr-1.5 pl-4"
    >
      <UIcon :name="icon" class="text-dimmed size-4 shrink-0" />

      <span class="text-muted text-sm font-medium">{{ label }}</span>

      <UButton
        :label="copied ? 'Copied' : 'Copy'"
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        color="neutral"
        variant="ghost"
        size="sm"
        class="ml-auto"
        @click="copy(props.code)"
      />
    </div>

    <pre
      class="p-4 text-sm leading-6 wrap-anywhere whitespace-pre-wrap"
    ><code>{{ code }}</code></pre>
  </div>
</template>
