<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Classes for the tile, such as `tile` from `iconColors` */
    color: string;
    icon: string;
    size?: "lg" | "md" | "sm";
  }>(),
  { size: "sm" },
);

const TILE_SIZES = { lg: "size-12", md: "size-10", sm: "size-8" };
const ICON_SIZES = { lg: "size-6", md: "size-5", sm: "size-4" };
</script>

<template>
  <span
    class="flex shrink-0 items-center justify-center rounded-[25%]"
    :class="[color, TILE_SIZES[size]]"
  >
    <UIcon :name="icon" :class="ICON_SIZES[size]" />
  </span>
</template>
