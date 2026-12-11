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
    <MDC :value="props.content || 'No content provided'" />
  </div>
</template>
