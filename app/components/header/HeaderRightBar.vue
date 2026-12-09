<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();

const headerItems: NavigationMenuItem[] = [
  {
    label: "Catalog",
    to: "/view",
    active: route.path.startsWith("/view"),
  },
  {
    label: "Documentation",
    to: "/docs",
    active: route.path.startsWith("/docs"),
  },
  {
    label: "Feedback",
    to: "/feedback",
    active: route.path.startsWith("/feedback"),
  },
  {
    icon: "mdi:bell-outline",
    to: "/inbox",
    active: route.path.startsWith("/inbox"),
    "aria-label": "Inbox",
  },
];
</script>

<template>
  <div class="flex items-center gap-3">
    <AppSearch />

    <UNavigationMenu :items="headerItems" />

    <UColorModeButton />

    <AppProfileDropdown />
  </div>
</template>
