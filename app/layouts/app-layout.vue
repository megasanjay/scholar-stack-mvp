<script setup lang="ts">
const route = useHeaderRoute();
const { isHidden } = useHeaderScroll();

const currentLayout = computed(() => {
  if (route.value.params.resourceid) {
    return "resource-layout";
  }

  if (route.value.params.collectionid) {
    return "collections-layout";
  }

  if (route.value.params.workspaceid) {
    return "workspace-layout";
  }

  return "default-layout";
});
</script>

<template>
  <div>
    <UHeader
      title=""
      to="/"
      :toggle="false"
      :class="{
        '-translate-y-full': isHidden,
        // The tabs below are always right under the header and have the border
        'border-b-0': currentLayout !== 'default-layout',
      }"
    >
      <template #left>
        <HeaderLeftBar />
      </template>

      <template #right>
        <HeaderRightBar />
      </template>
    </UHeader>

    <!-- Sticky, so the tabs are never cut in half under the header -->
    <div
      v-if="currentLayout !== 'default-layout'"
      class="border-default bg-default sticky z-40 border-b transition-[top] duration-200 motion-reduce:transition-none"
      :class="isHidden ? 'top-0' : 'top-(--ui-header-height)'"
    >
      <UContainer>
        <HeaderWorkspacesSubMenu
          v-if="currentLayout === 'workspace-layout'"
          :key="`workspace-${route.params.workspaceid}`"
        />

        <HeaderCollectionsSubMenu
          v-else
          :key="`collection-${route.params.collectionid}`"
        />
      </UContainer>
    </div>

    <main id="main-content" tabindex="-1" class="outline-none">
      <SkeletonBoundary><slot /></SkeletonBoundary>
    </main>
  </div>
</template>
