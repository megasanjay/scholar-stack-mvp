<script setup lang="ts">
const props = defineProps<{ variant: SkeletonVariant }>();

const hasAvatar = computed(() =>
  ["collection", "workspace"].includes(props.variant),
);
</script>

<template>
  <!-- Same frame as pages/inbox.vue -->
  <UContainer v-if="variant === 'inbox'" class="px-0 sm:px-0 lg:px-8">
    <div
      class="border-default flex h-[calc(100dvh-var(--ui-header-height)-1px)] overflow-hidden lg:border-x"
    >
      <div class="border-default w-full lg:w-[30%] lg:border-r">
        <div
          class="border-default flex h-(--ui-header-height) items-center justify-between border-b px-4 sm:px-6"
        >
          <USkeleton class="h-5 w-20" />

          <USkeleton class="h-7 w-28" />
        </div>

        <div
          v-for="n in 6"
          :key="n"
          class="border-default flex flex-col gap-2 border-b p-4 sm:px-6"
        >
          <USkeleton class="h-4 w-1/2" />

          <USkeleton class="h-3.5 w-5/6" />
        </div>
      </div>
    </div>
  </UContainer>

  <UContainer v-else>
    <UPage>
      <!-- Same spacing as UPageHeader -->
      <div class="flex items-center gap-4 py-8">
        <USkeleton v-if="hasAvatar" class="size-12 shrink-0 rounded-[25%]" />

        <div class="flex flex-1 flex-col gap-3">
          <USkeleton class="h-9 w-56 max-w-full" />

          <USkeleton class="h-5 w-96 max-w-full" />
        </div>
      </div>

      <UPageBody>
        <SkeletonBody :variant="variant" />
      </UPageBody>
    </UPage>
  </UContainer>
</template>
