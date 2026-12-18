<script setup lang="ts">
const route = useHeaderRoute();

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
      :ui="{
        root: currentLayout === 'default-layout' ? '' : 'border-b-0',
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

    <main>
      <SkeletonBoundary><slot /></SkeletonBoundary>
    </main>
  </div>
</template>
