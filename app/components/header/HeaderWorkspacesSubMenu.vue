<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";
const route = useRoute();

const navItems: NavigationMenuItem[] = [
  {
    label: "Collections",
    to: `/workspaces/${route.params.workspaceid}`,
    icon: "material-symbols:home-outline",
    active:
      route.path === `/workspaces/${route.params.workspaceid}` ? true : false,
  },
  {
    label: "Settings",
    to: `/workspaces/${route.params.workspaceid}/settings`,
    icon: "material-symbols:settings-outline",
    active: route.path.startsWith(
      `/workspaces/${route.params.workspaceid}/settings`,
    ),
  },
];
</script>

<template>
  <UNavigationMenu :items="navItems" highlight color="neutral" class="-mb-px" />
</template>
