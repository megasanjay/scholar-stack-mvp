<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

const { user } = useUserSession();
const route = useRoute();
const workspaceStore = useWorkspaceStore();
const collectionStore = useCollectionStore();

// The workspace in the URL, or on collection pages the collection's workspace
const currentWorkspaceId = computed(() => {
  if (route.params.workspaceid) {
    return route.params.workspaceid as string;
  }

  return route.params.collectionid ? workspaceStore.currentWorkspaceId : "";
});

// Log in returns to this page
const loginLink = computed(() => loginPath(route.fullPath));

const logout = useLogout();

const fullName = computed(() =>
  [user.value?.givenName, user.value?.familyName].filter(Boolean).join(" "),
);

const items = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: fullName.value,
      slot: "account" as const,
      type: "label",
    },
  ],
  [
    {
      icon: "i-lucide-layout-dashboard",
      label: "Dashboard",
      to: "/dashboard",
    },
    {
      icon: "i-lucide-user",
      label: "Profile",
      to: "/profile",
    },
    {
      icon: "i-lucide-star",
      label: "Starred",
      to: "/starred",
    },
  ],
  [
    {
      icon: "i-lucide-plus",
      label: "New collection",
      onSelect: () => collectionStore.showNewCollectionModal(),
    },
    ...(currentWorkspaceId.value
      ? [
          {
            icon: "i-lucide-eye-off",
            label: "Hidden collections",
            to: `/workspaces/${currentWorkspaceId.value}/settings/hidden-collections`,
          },
        ]
      : []),
  ],
  [
    {
      icon: "i-lucide-book-open",
      label: "Documentation",
      to: "/docs",
    },
    {
      icon: "i-lucide-message-square",
      label: "Feedback",
      to: "/feedback",
    },
  ],
  [
    {
      icon: "i-lucide-log-out",
      label: "Log out",
      onSelect: logout,
    },
  ],
]);
</script>

<template>
  <AuthState>
    <template #default="{ loggedIn }">
      <div v-if="!loggedIn" class="flex items-center gap-2">
        <!-- No room on phones, where it is in the public layout's menu -->
        <UButton
          :to="loginLink"
          label="Log in"
          color="neutral"
          variant="ghost"
          class="hidden sm:inline-flex"
        />

        <UButton to="/signup" label="Get started" />
      </div>

      <UDropdownMenu
        v-if="loggedIn"
        :items="items"
        :content="{ align: 'end', sideOffset: 8 }"
        :ui="{ content: 'w-64' }"
      >
        <template #account>
          <div class="flex min-w-0 items-center gap-3 py-1 text-left">
            <UAvatar
              :src="personAvatarUrl(user?.id, user?.imageUrl)"
              alt=""
              size="md"
              class="shrink-0"
            />

            <div class="flex min-w-0 flex-col">
              <span class="truncate text-sm font-medium text-(--ui-text)">
                {{ fullName || "Your account" }}
              </span>

              <span class="truncate text-xs font-normal text-(--ui-text-muted)">
                {{ user?.emailAddress }}
              </span>
            </div>
          </div>
        </template>

        <UButton
          :avatar="{
            alt: '',
            src: personAvatarUrl(user?.id, user?.imageUrl),
          }"
          color="neutral"
          variant="ghost"
          aria-label="Account menu"
          class="rounded-full"
        />
      </UDropdownMenu>
    </template>

    <template #placeholder>
      <!-- this will be rendered on server side -->
      <USkeleton class="size-9 rounded-full" />
    </template>
  </AuthState>
</template>
