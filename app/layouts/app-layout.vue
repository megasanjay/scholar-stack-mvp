<script setup lang="ts">
const route = useHeaderRoute();
const { isAtTop, isHidden } = useHeaderScroll();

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
        // At the top, the tabs below have the border
        'border-b-0': isAtTop && currentLayout !== 'default-layout',
      }"
    >
      <template #left>
        <HeaderLeftBar />
      </template>

      <template #right>
        <HeaderRightBar />
      </template>
    </UHeader>

    <div
      v-if="currentLayout !== 'default-layout'"
      class="border-default bg-default border-b"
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
