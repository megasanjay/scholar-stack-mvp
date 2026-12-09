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
  navigateTo(`/dashboard/workspaces/${workspaceid}`);

  fetchAllCollections(workspaceid);
};

const createNewWorkspace = () => {
  workspaceStore.showNewWorkspaceModal();
};

const navigateToCollection = (collectionid: number) => {
  navigateTo(`/dashboard/collections/${collectionid}`);

  fetchAllResources(collectionid);
};

const createNewCollection = () => {
  collectionStore.showNewCollectionModal();
};

const navigateToResource = (resourceid: string) => {
  navigateTo(
    `/dashboard/collections/${selectedCollection.value}/resources/${resourceid}`,
  );
};

const workspaceItems = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: "My Personal Workspace",
      id: personalWorkspace.value?.id || "",
      avatar: {
        src: entityAvatarUrl(personalWorkspace.value?.id),
        class: "rounded-md bg-transparent",
      },
      // to: `/dashboard/workspaces/${personalWorkspace.value?.id || ""}`,
      onSelect: () => {
        navigateToWorkspace(personalWorkspace.value?.id || "");
      },
    },
  ],
  ...(allOtherWorkspaces.value.length
    ? [
        allOtherWorkspaces.value.map((workspace: Workspace) => ({
          id: workspace.id,
          label: workspace.title,
          avatar: {
            src: entityAvatarUrl(workspace.id),
            class: "rounded-md bg-transparent",
          },
          // to: `/dashboard/workspaces/${workspace.id}`,
          onSelect: () => {
            navigateToWorkspace(workspace.id);
          },
        })),
      ]
    : []),
  [
    {
      label: "Create a new workspace",
      // to: "/dashboard/workspaces/new",
      onSelect: createNewWorkspace,
      icon: "ph:plus-circle-bold",
    },
  ],
]);

const collectionItems = computed<DropdownMenuItem[][]>(() => [
  ...(allCollections.value.length
    ? [
        allCollections.value.map((collection: Collection) => ({
          id: collection.id,
          label: collection.title,
          avatar: {
            src: entityAvatarUrl(collection.id),
            class: "rounded-md bg-transparent",
          },
          onSelect: () => {
            navigateToCollection(collection.id);
          },
        })),
      ]
    : []),
  [
    {
      label: "Create a new collection",
      onSelect: createNewCollection,
      icon: "ph:plus-circle-bold",
    },
  ],
]);

const resourceItems = computed<DropdownMenuItem[][]>(() => [
  ...(allResources.value.length
    ? [
        allResources.value.map((resource: ResourceType) => ({
          id: resource.id,
          label: resource.title || "Untitled resource",
          avatar: {
            src: entityAvatarUrl(resource.id),
            class: "rounded-md bg-transparent",
          },
          onSelect: () => {
            navigateToResource(resource.id);
          },
        })),
      ]
    : []),
]);
</script>

<template>
  <div class="flex min-w-0 items-center">
    <!-- Logo -->
    <NuxtLink
      to="/dashboard"
      class="hover:bg-elevated flex shrink-0 items-center rounded-md p-1.5 transition-colors"
      aria-label="Dashboard"
    >
      <AppLogoIcon class="size-5" />
    </NuxtLink>

    <!-- Workspace -->
    <TransitionFade>
      <div
        v-if="route.params.workspaceid || route.params.collectionid"
        class="flex min-w-0 items-center"
      >
        <span class="text-dimmed mx-1 text-lg font-light select-none">/</span>

        <USkeleton
          v-if="workspaceStore.getLoading && !currentWorkspace"
          class="h-6 w-28"
        />

        <div v-else class="flex min-w-0 items-center">
          <NuxtLink
            :to="`/dashboard/workspaces/${currentWorkspace?.id}`"
            class="hover:bg-elevated flex min-w-0 items-center gap-2 rounded-md px-2 py-1 transition-colors"
          >
            <UAvatar
              :src="entityAvatarUrl(currentWorkspace?.id)"
              size="2xs"
              class="shrink-0 rounded-squircle bg-transparent"
            />

            <span
              class="text-highlighted max-w-40 truncate text-sm font-medium"
            >
              {{ currentWorkspace?.title }}
            </span>
          </NuxtLink>

          <UDropdownMenu
            :items="workspaceItems"
            :content="{ align: 'start' }"
            :ui="{ content: 'w-max min-w-56' }"
          >
            <UButton
              icon="i-lucide-chevrons-up-down"
              color="neutral"
              variant="ghost"
              size="xs"
              class="text-muted"
              aria-label="Switch workspace"
            />

            <template #item-trailing="{ item }">
              <UIcon
                v-if="item.id === currentWorkspace?.id"
                name="i-lucide-check"
                class="text-primary size-4"
              />
            </template>
          </UDropdownMenu>
        </div>
      </div>
    </TransitionFade>

    <!-- Collection -->
    <TransitionFade>
      <div v-if="route.params.collectionid" class="flex min-w-0 items-center">
        <span class="text-dimmed mx-1 text-lg font-light select-none">/</span>

        <USkeleton
          v-if="collectionStore.getLoading && !currentCollection"
          class="h-6 w-28"
        />

        <div v-else class="flex min-w-0 items-center">
          <NuxtLink
            :to="`/dashboard/collections/${selectedCollection}`"
            class="hover:bg-elevated flex min-w-0 items-center gap-2 rounded-md px-2 py-1 transition-colors"
          >
            <UAvatar
              :src="entityAvatarUrl(selectedCollection)"
              size="2xs"
              class="shrink-0 rounded-squircle bg-transparent"
            />

            <span
              class="text-highlighted max-w-40 truncate text-sm font-medium"
            >
              {{ currentCollection?.title }}
            </span>
          </NuxtLink>

          <UDropdownMenu
            :items="collectionItems"
            :content="{ align: 'start' }"
            :ui="{ content: 'w-max min-w-56' }"
          >
            <UButton
              icon="i-lucide-chevrons-up-down"
              color="neutral"
              variant="ghost"
              size="xs"
              class="text-muted"
              aria-label="Switch collection"
            />

            <template #item-trailing="{ item }">
              <UIcon
                v-if="item.id === currentCollection?.id"
                name="i-lucide-check"
                class="text-primary size-4"
              />
            </template>
          </UDropdownMenu>
        </div>
      </div>
    </TransitionFade>

    <!-- Resource -->
    <TransitionFade>
      <div v-if="route.params.resourceid" class="flex min-w-0 items-center">
        <span class="text-dimmed mx-1 text-lg font-light select-none">/</span>

        <USkeleton
          v-if="resourceStore.getLoading && !currentResource"
          class="h-6 w-28"
        />

        <div v-else class="flex min-w-0 items-center">
          <NuxtLink
            :to="`/dashboard/collections/${selectedCollection}/resources/${selectedResource}`"
            class="hover:bg-elevated flex min-w-0 items-center gap-2 rounded-md px-2 py-1 transition-colors"
          >
            <UAvatar
              :src="entityAvatarUrl(selectedResource)"
              size="2xs"
              class="shrink-0 rounded-squircle bg-transparent"
            />

            <span
              v-if="currentResource?.title"
              class="text-highlighted max-w-40 truncate text-sm font-medium"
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
          </NuxtLink>

          <UDropdownMenu
            v-if="resourceItems.length"
            :items="resourceItems"
            :content="{ align: 'start' }"
            :ui="{ content: 'w-max min-w-56 max-h-80' }"
          >
            <UButton
              icon="i-lucide-chevrons-up-down"
              color="neutral"
              variant="ghost"
              size="xs"
              class="text-muted"
              aria-label="Switch resource"
            />

            <template #item-trailing="{ item }">
              <UIcon
                v-if="item.id === currentResource?.id"
                name="i-lucide-check"
                class="text-primary size-4"
              />
            </template>
          </UDropdownMenu>
        </div>
      </div>
    </TransitionFade>

    <ModalNewWorkspace />

    <ModalNewCollection
      v-if="route.params.collectionid"
      :workspaceid="selectedWorkspace"
    />
  </div>
</template>
