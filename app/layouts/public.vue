<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();
const { loggedIn: isLoggedIn } = useUserSession();
const { isHidden } = useHeaderScroll();
const marqueesPaused = useMarqueesPaused();
// The error page fits the window, with the footer at the bottom
const error = useError();

const animationLabel = computed(() =>
  marqueesPaused.value ? "Play animations" : "Pause animations",
);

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
  <div :class="{ 'flex min-h-dvh flex-col': error }">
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
            aria-label="Main"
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
          aria-label="Main"
          orientation="vertical"
          class="-mx-2.5"
        />
      </template>
    </UHeader>

    <UMain
      id="main-content"
      tabindex="-1"
      class="outline-none"
      :class="{ 'flex min-h-0 flex-1 flex-col': error }"
    >
      <slot />
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-muted text-sm">
          Copyright © {{ new Date().getFullYear() }}
        </p>
      </template>

      <p class="text-muted text-center text-sm">
        Made with <span aria-hidden="true">♥</span>

        <span class="sr-only">love</span> by the FAIR Data Innovations Hub
      </p>

      <template #right>
        <!-- Only the home and error pages have animations that keep moving -->
        <UTooltip v-if="route.path === '/' || error" :text="animationLabel">
          <UButton
            :icon="marqueesPaused ? 'i-lucide-play' : 'i-lucide-pause'"
            color="neutral"
            variant="ghost"
            :aria-label="animationLabel"
            class="motion-reduce:hidden"
            @click="marqueesPaused = !marqueesPaused"
          />
        </UTooltip>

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
