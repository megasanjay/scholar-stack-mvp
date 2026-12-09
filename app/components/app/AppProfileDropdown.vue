<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

const { clear, user } = useUserSession();
const route = useRoute();
const workspaceStore = useWorkspaceStore();

// The workspace in the URL, or on collection pages the collection's workspace
const currentWorkspaceId = computed(() => {
  if (route.params.workspaceid) {
    return route.params.workspaceid as string;
  }

  return route.params.collectionid ? workspaceStore.currentWorkspaceId : "";
});

const logout = async () => {
  clear();
  await navigateTo("/login");
};

const items = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: `${user?.value?.givenName} ${user?.value?.familyName}`,
      avatar: {
        src: personAvatarUrl(user?.value?.id),
      },
      type: "label",
    },
    {
      icon: "material-symbols:account-circle",
      label: "Account settings",
      to: "/account/settings",
    },
  ],
  [
    {
      icon: "material-symbols:dashboard",
      label: "Dashboard",
      to: "/dashboard",
    },
    {
      icon: "material-symbols:home",
      label: "Home page",
      to: "/",
    },
  ],
  [
    {
      icon: "material-symbols:add-circle",
      label: "Create a new workspace",
    },
    {
      icon: "material-symbols:star",
      label: "Starred collections",
      to: "/collections/starred",
    },
    {
      icon: "material-symbols:visibility-off",
      label: "Hidden collections",
      to: `/dashboard/workspaces/${currentWorkspaceId.value}/settings/hidden-collections`,
      disabled: !currentWorkspaceId.value,
    },
  ],
  [
    {
      icon: "majesticons:logout",
      label: "Logout",
      onSelect: logout,
    },
  ],
]);
</script>

<template>
  <AuthState>
    <template #default="{ loggedIn }">
      <div v-if="!loggedIn" class="flex items-center gap-2">
        <UButton to="/login" label="Log in" color="neutral" variant="ghost" />

        <UButton to="/signup" label="Get started" />
      </div>

      <UDropdownMenu
        v-if="loggedIn"
        :items="items"
        arrow
        :content="{
          align: 'end',
        }"
        :ui="{
          content: 'w-48',
        }"
      >
        <UButton
          :avatar="{
            src: personAvatarUrl(user?.id),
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
