<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();
const { loggedIn: isLoggedIn } = useUserSession();
const { isHidden } = useHeaderScroll();

const footerItems: NavigationMenuItem[] = [
  {
    label: "Made with ♥ by the FAIR Data Innovations Hub",
  },
];

const headerItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Catalog",
    icon: "i-lucide-library",
    to: "/view",
    active: route.path.startsWith("/view"),
  },
  {
    label: "Docs",
    icon: "i-lucide-book-open",
    to: "/docs",
    active: route.path.startsWith("/docs"),
  },
  {
    label: "Feedback",
    icon: "i-lucide-message-square",
    to: "/feedback",
  },
]);

// The mobile menu also carries the Dashboard and Log in links, which the bar
// hides on small screens
const mobileItems = computed<NavigationMenuItem[]>(() => [
  ...(isLoggedIn.value
    ? [
        {
          label: "Dashboard",
          icon: "i-lucide-layout-dashboard",
          to: "/dashboard",
        },
      ]
    : []),
  ...headerItems.value,
  ...(isLoggedIn.value
    ? []
    : [
        {
          class: "sm:hidden",
          label: "Log in",
          icon: "i-lucide-log-in",
          to: loginPath(route.fullPath),
        },
      ]),
]);
</script>

<template>
  <div>
    <UHeader :class="{ '-translate-y-full': isHidden }">
      <template #left>
        <NuxtLink
          to="/"
          aria-label="SciConnect home"
          class="flex items-center gap-2"
        >
          <AppLogoIcon class="size-6" />

          <span class="text-highlighted text-lg font-bold tracking-tight">
            SciConnect
          </span>
        </NuxtLink>
      </template>

      <template #right>
        <div class="flex items-center gap-1.5">
          <UNavigationMenu
            :items="headerItems"
            color="neutral"
            class="hidden lg:flex"
          />

          <USeparator orientation="vertical" class="mx-1 hidden h-5 lg:block" />

          <AuthState v-slot="{ loggedIn }">
            <UButton
              v-if="loggedIn"
              label="Dashboard"
              icon="i-lucide-layout-dashboard"
              to="/dashboard"
              color="neutral"
              variant="ghost"
              class="hidden sm:inline-flex"
            />
          </AuthState>

          <UTooltip text="GitHub">
            <UButton
              icon="i-simple-icons-github"
              to="https://github.com/fairdataihub/sciconnect"
              target="_blank"
              color="neutral"
              variant="ghost"
              aria-label="GitHub"
              class="hidden sm:inline-flex"
            />
          </UTooltip>

          <!-- Also in the footer, for phones -->
          <UColorModeButton class="hidden sm:inline-flex" />

          <USeparator orientation="vertical" class="mx-1 hidden h-5 sm:block" />

          <AppProfileDropdown />
        </div>
      </template>

      <template #body>
        <UNavigationMenu
          :items="mobileItems"
          orientation="vertical"
          class="-mx-2.5"
        />
      </template>
    </UHeader>

    <UMain>
      <slot />
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-muted text-sm">
          Copyright © {{ new Date().getFullYear() }}
        </p>
      </template>

      <UNavigationMenu :items="footerItems" variant="link" color="primary" />

      <template #right>
        <UColorModeButton />

        <UButton
          icon="i-simple-icons-github"
          color="neutral"
          variant="ghost"
          to="https://github.com/fairdataihub/sciconnect"
          target="_blank"
          aria-label="GitHub"
        />

        <UButton
          icon="i-simple-icons-linkedin"
          color="neutral"
          variant="ghost"
          to="https://www.linkedin.com/company/fairdataihub"
          target="_blank"
          aria-label="LinkedIn"
        />
      </template>
    </UFooter>
  </div>
</template>
