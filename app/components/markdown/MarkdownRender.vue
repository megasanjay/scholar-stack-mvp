<script setup lang="ts">
const props = defineProps({
  content: {
    default: "",
    type: String,
  },
  size: {
    default: "lg",
    type: String as PropType<"sm" | "base" | "lg">,
  },
});

const sizeClass = {
  base: "prose-base",
  lg: "prose-lg",
  sm: "prose-sm",
};
</script>

<template>
  <div
    class="prose:stone prose dark:prose-invert max-w-none"
    :class="[sizeClass[size], { 'pt-2': size === 'lg' }]"
  >
    <!-- Only the sanitized body is rendered. Front matter (the slot's data) is
         left out, since it can pick the root component and its props -->
    <MDC v-slot="{ body }" :value="props.content || 'No content provided'">
      <MDCRenderer v-if="body" :body="sanitizeMarkdown(body)" />
    </MDC>
  </div>
</template>
