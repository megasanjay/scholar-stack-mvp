<script setup lang="ts">
import { useClipboard } from "@vueuse/core";

const props = defineProps<{
  code: string;
  icon: string;
  label: string;
  /** Colors the code. Leave out for plain text */
  lang?: CodeLanguage;
}>();

const { copied, copy } = useClipboard({ legacy: true });

const parts = ref<CodePart[]>([{ text: props.code }]);

// Colored after the page loads, so the code shows without waiting for the
// highlighter
onMounted(async () => {
  if (props.lang) {
    parts.value = await highlightCode(props.code, props.lang);
  }
});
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
    ><code><span v-for="(part, index) in parts" :key="index" :style="part.style" :class="{ 'text-(--shiki-light) dark:text-(--shiki-dark)': part.style }">{{ part.text }}</span></code></pre>
  </div>
</template>
