<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import { useWorkspaceStore } from "@/stores/workspace";

const toast = useToast();
const route = useHeaderRoute();

const workspaceStore = useWorkspaceStore();
const collectionStore = useCollectionStore();
const resourceStore = useResourceStore();

const selectedWorkspace = ref("");
const selectedCollection = ref(0);
const selectedResource = ref("");

const personalWorkspace = computed(() => {
  return workspaceStore.workspaces.find(
    (workspace: Workspace) => workspace.type === "personal",
  );
});

const allOtherWorkspaces = computed(() => {
  return workspaceStore.workspaces.filter(
    (workspace: Workspace) => workspace.type !== "personal",
  );
});

const currentWorkspace = computed(() => {
  const allWorkspaces = workspaceStore.workspaces;

  return allWorkspaces.find(
    (workspace: Workspace) => workspace.id === selectedWorkspace.value,
  );
});

const allCollections = computed(() => {
  return collectionStore.collections;
});

const currentCollection = computed(() => {
  const allCollections = collectionStore.collections;

  return allCollections.find(
    (collection: Collection) => collection.id === selectedCollection.value,
  );
});

const allResources = computed(() => {
  return resourceStore.resources;
});

const currentResource = computed(() => {
  const allResources = resourceStore.resources;

  return allResources.find(
    (resource: ResourceType) => resource.id === selectedResource.value,
  );
});

const fetchAllWorkspaces = async (workspaceid: string) => {
  if (workspaceid === currentWorkspace.value?.id) return;

  workspaceStore.getLoading = true;

  const { data: workspaces, error } = await useFetch("/api/workspaces", {});

  workspaceStore.getLoading = false;

  if (error.value) {
    console.error(error.value);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your workspaces",
      icon: "i-lucide-circle-alert",
    });
  }

  if (workspaces.value) {
    workspaceStore.setWorkspaces(
      workspaces.value?.length > 0 ? (workspaces.value as Workspace[]) : [],
    );

    workspaceStore.sortWorkspaces();
  }
};

const fetchAllCollections = async (
  workspaceid: string,
  collectionid: number = 0,
) => {
  if (collectionid === currentCollection.value?.id) return;

  collectionStore.getLoading = true;

  const { data: workspace, error } = await useFetch(
    `/api/workspaces/${workspaceid}`,
    {},
  );

  collectionStore.getLoading = false;

  if (error.value) {
    console.error(error.value);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your collections",
      icon: "i-lucide-circle-alert",
    });
  }

  if (workspace.value) {
    collectionStore.setCollections(
      workspace.value?.collections.length > 0
        ? workspace.value.collections
        : [],
    );

    collectionStore.sortCollections();
  }
};

const fetchAllResources = async (
  collectionid: number,
  resourceid: string = "",
) => {
  if (resourceid === currentResource.value?.id) return;
  resourceStore.getLoading = true;

  const { data: collection, error } = await useFetch(
    `/api/collections/${collectionid}`,
    {},
  );

  resourceStore.getLoading = false;

  if (error.value) {
    console.error(error.value);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your resources",
      icon: "i-lucide-circle-alert",
    });
  }

  if (collection.value) {
    resourceStore.setResources(
      collection.value?.resources.length > 0
        ? (collection.value.resources as ResourceType[])
        : [],
    );

    resourceStore.sortResources();
  }
};

const selectWorkspace = (workspaceid: string) => {
  selectedWorkspace.value = workspaceid;
  workspaceStore.currentWorkspaceId = workspaceid;
  fetchAllWorkspaces(workspaceid);
};

// Collection URLs don't include the workspace, so ask which one it's in
const selectCollection = async (collectionid: string) => {
  const id = parseInt(collectionid);
  const isOpen = () => route.value.params.collectionid === collectionid;

  selectedCollection.value = id;
  collectionStore.getLoading = true;

  // $fetch doesn't send the user's cookies during SSR, so this would be a 401.
  // The browser looks it up when the page hydrates
  if (import.meta.server) return;

  try {
    const { workspaceId } = await $fetch(`/api/collections/${id}/permissions`);

    // Another page was opened in the meantime
    if (!isOpen()) return;

    selectWorkspace(workspaceId);
    await fetchAllCollections(workspaceId, id);
  } catch (error) {
    console.error(error);
  } finally {
    if (isOpen()) collectionStore.getLoading = false;
  }
};

// Update the selection when the route changes
watch(
  () => route.value.params.workspaceid as string | undefined,
  (workspaceid) => {
    if (workspaceid) selectWorkspace(workspaceid);
  },
  { immediate: true },
);

watch(
  () => route.value.params.collectionid as string | undefined,
  (collectionid) => {
    if (collectionid) selectCollection(collectionid);
  },
  { immediate: true },
);

watch(
  () =>
    [route.value.params.collectionid, route.value.params.resourceid] as (
      string | undefined
    )[],
  ([collectionid, resourceid]) => {
    if (!collectionid || !resourceid) return;

    selectedResource.value = resourceid;
    fetchAllResources(parseInt(collectionid), resourceid);
  },
  { immediate: true },
);

const navigateToWorkspace = (workspaceid: string) => {
  navigateTo(`/workspaces/${workspaceid}`);

  fetchAllCollections(workspaceid);
};

const createNewWorkspace = () => {
  workspaceStore.showNewWorkspaceModal();
};

const navigateToCollection = (collectionid: number) => {
  navigateTo(`/collections/${collectionid}`);

  fetchAllResources(collectionid);
};

const createNewCollection = () => {
  collectionStore.showNewCollectionModal();
};

const navigateToResource = (resourceid: string) => {
  navigateTo(
    `/collections/${selectedCollection.value}/resources/${resourceid}`,
  );
};

const avatarFor = (seed: string | number | undefined, imageUrl?: string) => ({
  alt: "",
  src: entityAvatarUrl(seed, imageUrl),
  size: "xs" as const,
});

const workspaceItems = computed<DropdownMenuItem[][]>(() => [
  [
    { type: "label", label: "Workspaces" },
    {
      label: "My Personal Workspace",
      id: personalWorkspace.value?.id || "",
      avatar: avatarFor(
        personalWorkspace.value?.id,
        personalWorkspace.value?.imageUrl,
      ),
      onSelect: () => {
        navigateToWorkspace(personalWorkspace.value?.id || "");
      },
    },
    ...allOtherWorkspaces.value.map((workspace: Workspace) => ({
      id: workspace.id,
      label: workspace.title,
      avatar: avatarFor(workspace.id, workspace.imageUrl),
      onSelect: () => {
        navigateToWorkspace(workspace.id);
      },
    })),
  ],
  [
    {
      label: "New workspace",
      icon: "i-lucide-plus",
      onSelect: createNewWorkspace,
    },
  ],
]);

const collectionItems = computed<DropdownMenuItem[][]>(() => [
  ...(allCollections.value.length
    ? [
        [
          { type: "label" as const, label: "Collections" },
          ...allCollections.value.map((collection: Collection) => ({
            id: collection.id,
            label: collection.title,
            avatar: avatarFor(collection.id, collection.imageUrl),
            onSelect: () => {
              navigateToCollection(collection.id);
            },
          })),
        ],
      ]
    : []),
  [
    {
      label: "New collection",
      icon: "i-lucide-plus",
      onSelect: createNewCollection,
    },
  ],
]);

const resourceItems = computed<DropdownMenuItem[][]>(() =>
  allResources.value.length
    ? [
        [
          { type: "label", label: "Resources" },
          ...allResources.value.map((resource: ResourceType) => ({
            id: resource.id,
            label: resource.title || "Untitled resource",
            avatar: avatarFor(resource.id),
            onSelect: () => {
              navigateToResource(resource.id);
            },
          })),
        ],
      ]
    : [],
);
</script>

<template>
  <nav aria-label="Breadcrumb" class="flex min-w-0 items-center gap-0.5">
    <!-- Logo -->
    <NuxtLink
      to="/dashboard"
      class="hover:bg-elevated/70 flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 transition-colors"
      :aria-label="`${APP_NAME} dashboard`"
    >
      <AppLogoIcon class="size-5" />

      <span
        class="text-highlighted hidden text-base font-bold tracking-tight md:inline"
      >
        {{ APP_NAME }}
      </span>
    </NuxtLink>

    <!-- Workspace -->
    <TransitionFade>
      <HeaderBreadcrumbItem
        v-if="route.params.workspaceid || route.params.collectionid"
        :class="{ 'max-sm:hidden': route.params.resourceid }"
        :to="`/workspaces/${currentWorkspace?.id}`"
        :avatar-seed="currentWorkspace?.id"
        :image-url="currentWorkspace?.imageUrl"
        :title="currentWorkspace?.title"
        :items="workspaceItems"
        :current-id="currentWorkspace?.id"
        :loading="
          (workspaceStore.getLoading || collectionStore.getLoading) &&
          !currentWorkspace
        "
        :current="!route.params.collectionid"
        switch-label="Switch workspace"
      />
    </TransitionFade>

    <!-- Collection -->
    <TransitionFade>
      <HeaderBreadcrumbItem
        v-if="route.params.collectionid"
        :to="`/collections/${selectedCollection}`"
        :avatar-seed="selectedCollection"
        :image-url="currentCollection?.imageUrl"
        :title="currentCollection?.title"
        :items="collectionItems"
        :current-id="currentCollection?.id"
        :loading="collectionStore.getLoading && !currentCollection"
        :current="!route.params.resourceid"
        switch-label="Switch collection"
      />
    </TransitionFade>

    <!-- Resource -->
    <TransitionFade>
      <HeaderBreadcrumbItem
        v-if="route.params.resourceid"
        :to="`/collections/${selectedCollection}/resources/${selectedResource}`"
        :avatar-seed="selectedResource"
        :title="currentResource?.title"
        :items="resourceItems"
        :current-id="currentResource?.id"
        :loading="resourceStore.getLoading && !currentResource"
        current
        switch-label="Switch resource"
      >
        <span
          v-if="currentResource?.title"
          class="text-highlighted max-w-28 truncate text-sm font-semibold sm:max-w-52"
        >
          {{ currentResource.title }}
        </span>

        <UBadge
          v-else
          color="success"
          size="sm"
          variant="subtle"
          class="pointer-events-none"
        >
          New
        </UBadge>
      </HeaderBreadcrumbItem>
    </TransitionFade>
  </nav>
</template>
