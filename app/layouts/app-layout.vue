<script setup lang="ts">
const route = useRoute();

const currentLayout = computed(() => {
  if (route.params.resourceid) {
    return "resource-layout";
  }

  if (route.params.collectionid) {
    return "collections-layout";
  }

  if (route.params.workspaceid) {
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
          :key="route.fullPath"
        />

        <HeaderCollectionsSubMenu v-else :key="route.fullPath" />
      </UContainer>
    </div>

    <main>
      <slot />
    </main>
  </div>
</template>
