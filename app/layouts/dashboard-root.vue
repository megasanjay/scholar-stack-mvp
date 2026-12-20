<script setup lang="ts">
const { isHidden } = useHeaderScroll();
</script>

<template>
  <div>
    <UHeader :class="{ '-translate-y-full': isHidden }">
      <template #left>
        <NuxtLink
          to="/"
          aria-label="SciConnect home"
          class="flex items-center gap-2"
        >
          <AppLogoIcon class="size-6" />

          <span class="text-highlighted text-lg font-bold tracking-tight">
            SciConnect
          </span>
        </NuxtLink>
      </template>

      <template #right>
        <HeaderRightBar />
      </template>
    </UHeader>

    <UMain>
      <SkeletonBoundary><slot /></SkeletonBoundary>
    </UMain>
  </div>
</template>
