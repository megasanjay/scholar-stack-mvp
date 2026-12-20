<script setup lang="ts">
defineProps<{
  parts: CodePart[];
  wrap: boolean;
}>();
</script>

<template>
  <pre
    class="bg-elevated overflow-auto rounded-lg p-4 text-sm"
    :class="wrap ? 'wrap-anywhere whitespace-pre-wrap' : 'whitespace-pre'"
    tabindex="0"
  ><code><span v-for="(part, index) in parts" :key="index" :style="part.style" class="text-(--shiki-light) dark:text-(--shiki-dark)">{{ part.text }}</span></code></pre>
</template>
