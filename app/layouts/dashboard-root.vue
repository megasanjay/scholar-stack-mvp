<script setup lang="ts">
const { isHidden } = useHeaderScroll();
</script>

<template>
  <div>
    <UHeader :class="{ '-translate-y-full': isHidden }">
      <template #left>
        <NuxtLink
          to="/"
          :aria-label="`${APP_NAME} home`"
          class="flex items-center gap-2"
        >
          <AppLogoIcon class="size-6" />

          <span
            class="text-highlighted hidden text-lg font-bold tracking-tight sm:inline"
          >
            {{ APP_NAME }}
          </span>
        </NuxtLink>
      </template>

      <template #right>
        <HeaderRightBar />
      </template>
    </UHeader>

    <UMain id="main-content" tabindex="-1" class="outline-none">
      <SkeletonBoundary><slot /></SkeletonBoundary>
    </UMain>
  </div>
</template>
