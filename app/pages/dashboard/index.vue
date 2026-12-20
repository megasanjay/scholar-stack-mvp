<script setup lang="ts">
import { useWorkspaceStore } from "@/stores/workspace";

definePageMeta({
  layout: "dashboard-root",
  middleware: ["auth"],
  skeleton: "workspaces",
});

useSeoMeta({
  title: "Dashboard",
});

const toast = useToast();
const { user } = useUserSession();

const workspaceStore = useWorkspaceStore();

const filterText = ref("");

const {
  data: workspaces,
  error,
  refresh: refreshWorkspaces,
} = await useFetch("/api/workspaces", {});

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    icon: "i-lucide-circle-alert",
  });

  navigateTo("/");
}

// Time-of-day greeting is set on the client: the server's clock and
// timezone would not match the user's and cause a hydration mismatch
const greeting = ref("Welcome back");

onMounted(() => {
  const hour = new Date().getHours();

  if (hour < 12) greeting.value = "Good morning";
  else if (hour < 18) greeting.value = "Good afternoon";
  else greeting.value = "Good evening";
});

const personalWorkspace = computed(() =>
  workspaces.value?.find((workspace) => workspace.type === "personal"),
);

const otherWorkspaces = computed(
  () =>
    workspaces.value?.filter((workspace) => workspace.type !== "personal") ??
    [],
);

const filteredWorkspaces = computed(() => {
  const query = filterText.value.trim().toLowerCase();

  if (!query) return otherWorkspaces.value;

  return otherWorkspaces.value.filter(
    (workspace) =>
      workspace.title.toLowerCase().includes(query) ||
      workspace.description.toLowerCase().includes(query),
  );
});

const totalCollections = computed(
  () =>
    workspaces.value?.reduce(
      (sum, workspace) => sum + workspace.collectionCount,
      0,
    ) ?? 0,
);

const roleColor = (role: string) => {
  if (role === "owner") return "primary";
  if (role === "admin") return "info";

  return "neutral";
};

const pluralize = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

workspaceStore.setWorkspaces(workspaces.value || []);

const onInviteAccepted = async () => {
  await refreshWorkspaces();
  workspaceStore.setWorkspaces(workspaces.value || []);
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        :title="`${greeting}${user?.givenName ? `, ${user.givenName}` : ''}`"
        :description="`You have ${pluralize(workspaces?.length ?? 0, 'workspace')} and ${pluralize(totalCollections, 'collection')}.`"
      >
        <template #links>
          <UButton
            color="primary"
            icon="mdi:plus"
            @click="workspaceStore.showNewWorkspaceModal"
          >
            <span class="w-max"> New workspace </span>
          </UButton>
        </template>
      </UPageHeader>

      <UPageBody>
        <div class="flex flex-col gap-12">
          <WorkspaceInvites @accepted="onInviteAccepted" />

          <!-- Personal workspace -->
          <section v-if="personalWorkspace" class="flex flex-col gap-4">
            <h2
              class="text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
            >
              Personal
            </h2>

            <NuxtLink
              :to="`/workspaces/${personalWorkspace.id}`"
              class="group relative flex flex-col gap-5 overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg) p-6 transition-all hover:border-(--ui-primary)/50 hover:shadow-lg sm:flex-row sm:items-center sm:justify-between"
            >
              <div class="flex items-center gap-4">
                <UAvatar
                  alt=""
                  size="3xl"
                  class="rounded-[25%] bg-transparent"
                  :src="
                    entityAvatarUrl(
                      personalWorkspace.id,
                      personalWorkspace.imageUrl,
                    )
                  "
                />

                <div class="flex flex-col gap-1">
                  <div class="flex items-center gap-2">
                    <span class="text-xl font-semibold">
                      {{ personalWorkspace.title }}
                    </span>

                    <UBadge color="warning" variant="subtle" size="sm">
                      Personal
                    </UBadge>
                  </div>

                  <span class="text-sm text-(--ui-text-muted)">
                    {{
                      personalWorkspace.description ||
                      "Your private space for collections only you manage."
                    }}
                  </span>
                </div>
              </div>

              <div class="flex items-center gap-6">
                <div class="flex flex-col">
                  <span class="text-2xl font-semibold">
                    {{ personalWorkspace.collectionCount }}
                  </span>

                  <span class="text-xs text-(--ui-text-muted)">
                    {{
                      personalWorkspace.collectionCount === 1
                        ? "Collection"
                        : "Collections"
                    }}
                  </span>
                </div>

                <UIcon
                  name="i-lucide-arrow-right"
                  class="size-5 text-(--ui-text-muted) transition-transform group-hover:translate-x-1 group-hover:text-(--ui-primary)"
                />
              </div>
            </NuxtLink>
          </section>

          <!-- Team workspaces -->
          <section class="flex flex-col gap-4">
            <div
              class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <h2
                class="text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
              >
                Team workspaces
                <span
                  v-if="otherWorkspaces.length"
                  class="ml-1 text-(--ui-text-dimmed)"
                >
                  ({{ otherWorkspaces.length }})
                </span>
              </h2>

              <UInput
                v-if="otherWorkspaces.length"
                v-model="filterText"
                placeholder="Filter workspaces..."
                aria-label="Filter workspaces"
                icon="iconamoon:search-duotone"
                type="search"
                class="w-full sm:w-72"
              />
            </div>

            <div
              v-if="filteredWorkspaces.length"
              class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
            >
              <NuxtLink
                v-for="workspace in filteredWorkspaces"
                :key="workspace.id"
                :to="`/workspaces/${workspace.id}`"
                class="group flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-5 transition-all hover:-translate-y-0.5 hover:border-(--ui-primary)/50 hover:shadow-lg"
              >
                <div class="flex items-start justify-between gap-3">
                  <UAvatar
                    alt=""
                    size="xl"
                    class="rounded-[25%] bg-transparent"
                    :src="entityAvatarUrl(workspace.id, workspace.imageUrl)"
                  />

                  <UBadge
                    :color="roleColor(workspace.role)"
                    variant="subtle"
                    size="sm"
                    class="capitalize"
                  >
                    {{ workspace.role }}
                  </UBadge>
                </div>

                <div class="flex flex-1 flex-col gap-1">
                  <span
                    class="font-semibold transition-colors group-hover:text-(--ui-primary)"
                  >
                    {{ workspace.title }}
                  </span>

                  <p class="line-clamp-2 text-sm text-(--ui-text-muted)">
                    {{ workspace.description || "No description provided." }}
                  </p>
                </div>

                <div
                  class="flex items-center gap-4 border-t border-(--ui-border) pt-4 text-xs text-(--ui-text-muted)"
                >
                  <span class="flex items-center gap-1">
                    <UIcon name="i-lucide-library" class="size-4" />
                    {{ pluralize(workspace.collectionCount, "collection") }}
                  </span>

                  <span class="flex items-center gap-1">
                    <UIcon name="i-lucide-users" class="size-4" />
                    {{ pluralize(workspace.memberCount, "member") }}
                  </span>

                  <span class="ml-auto">
                    {{ $dayjs(workspace.updated).fromNow() }}
                  </span>
                </div>
              </NuxtLink>
            </div>

            <!-- No results for the current filter -->
            <div
              v-else-if="otherWorkspaces.length"
              class="flex flex-col items-center gap-2 rounded-xl border border-dashed border-(--ui-border-accented) px-4 py-10"
            >
              <UIcon
                name="i-lucide-search-x"
                class="size-8 text-(--ui-text-dimmed)"
              />

              <p class="font-medium">No workspaces match "{{ filterText }}"</p>

              <UButton variant="link" size="sm" @click="filterText = ''">
                Clear filter
              </UButton>
            </div>

            <!-- No team workspaces at all -->
            <div
              v-else
              class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-(--ui-border-accented) px-4 py-12 text-center"
            >
              <PictureTiles
                :tiles="[
                  { color: iconColors.indigo.tile, icon: 'i-lucide-user' },
                  { color: iconColors.teal.tile, icon: 'i-lucide-building-2' },
                  { color: iconColors.emerald.tile, icon: 'i-lucide-user' },
                ]"
              />

              <p class="text-lg font-medium">No team workspaces yet</p>

              <p class="max-w-sm text-sm text-(--ui-text-muted)">
                Create a workspace to organize collections and work on them with
                your team.
              </p>

              <UButton
                color="primary"
                variant="soft"
                icon="mdi:plus"
                class="mt-2"
                @click="workspaceStore.showNewWorkspaceModal"
              >
                Create a workspace
              </UButton>
            </div>
          </section>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
