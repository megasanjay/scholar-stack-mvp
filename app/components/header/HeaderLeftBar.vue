<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import { useWorkspaceStore } from "@/stores/workspace";

const toast = useToast();
const route = useRoute();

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
    console.log(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your workspaces",
      icon: "material-symbols:error",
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
    console.log(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your collections",
      icon: "material-symbols:error",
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
    console.log(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your resources",
      icon: "material-symbols:error",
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

// watch for route changes and update selected workspace
watchEffect(() => {
  const workspaceid = route.params.workspaceid as string | undefined;
  const collectionid = route.params.collectionid as string | undefined;
  const resourceid = route.params.resourceid as string | undefined;

  if (workspaceid) {
    selectWorkspace(workspaceid);
  }

  if (collectionid) {
    const id = parseInt(collectionid);

    selectedCollection.value = id;

    // Collection URLs don't include the workspace, so ask which one it's in
    $fetch(`/api/collections/${id}/permissions`)
      .then(({ workspaceId }) => {
        selectWorkspace(workspaceId);
        fetchAllCollections(workspaceId, id);
      })
      .catch((error) => {
        console.error(error);
      });
  }

  if (collectionid && resourceid) {
    selectedResource.value = resourceid;
    fetchAllResources(parseInt(collectionid), resourceid);
  }
});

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

const avatarFor = (seed: string | number | undefined) => ({
  src: entityAvatarUrl(seed),
  size: "xs" as const,
});

const workspaceItems = computed<DropdownMenuItem[][]>(() => [
  [
    { type: "label", label: "Workspaces" },
    {
      label: "My Personal Workspace",
      id: personalWorkspace.value?.id || "",
      avatar: avatarFor(personalWorkspace.value?.id),
      onSelect: () => {
        navigateToWorkspace(personalWorkspace.value?.id || "");
      },
    },
    ...allOtherWorkspaces.value.map((workspace: Workspace) => ({
      id: workspace.id,
      label: workspace.title,
      avatar: avatarFor(workspace.id),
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
            avatar: avatarFor(collection.id),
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
  <div class="flex min-w-0 items-center gap-0.5">
    <!-- Logo -->
    <NuxtLink
      to="/dashboard"
      class="hover:bg-elevated/70 flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 transition-colors"
      aria-label="SciConnect dashboard"
    >
      <AppLogoIcon class="size-5" />

      <span
        class="text-highlighted hidden text-base font-bold tracking-tight md:inline"
      >
        SciConnect
      </span>
    </NuxtLink>

    <!-- Workspace -->
    <TransitionFade>
      <HeaderBreadcrumbItem
        v-if="route.params.workspaceid || route.params.collectionid"
        :to="`/workspaces/${currentWorkspace?.id}`"
        :avatar-seed="currentWorkspace?.id"
        :title="currentWorkspace?.title"
        :items="workspaceItems"
        :current-id="currentWorkspace?.id"
        :loading="workspaceStore.getLoading && !currentWorkspace"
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

    <ModalNewWorkspace />

    <ModalNewCollection
      v-if="route.params.collectionid"
      :workspaceid="selectedWorkspace"
    />
  </div>
</template>
