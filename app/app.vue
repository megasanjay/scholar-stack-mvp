<script setup lang="ts">
const { loggedIn } = useUserSession();

const colorMode = useColorMode();

const color = computed(() =>
  colorMode.value === "dark" ? "#111827" : "white",
);

useHead({
  htmlAttrs: {
    lang: "en",
  },
  link: [
    { href: "/favicon-96x96.png", rel: "icon" },
    { href: "/favicon.svg", rel: "icon" },
    { href: "/favicon.ico", rel: "shortcut icon" },
    { href: "/apple-touch-icon.png", rel: "apple-touch-icon" },
    { href: "/site.webmanifest", rel: "manifest" },
  ],
  meta: [
    { charset: "utf-8" },
    { name: "viewport", content: "width=device-width, initial-scale=1" },
    { name: "theme-color", content: color, key: "theme-color" },
  ],
});

// The image shown when a page is shared
const shareImage = `https://kalai.fairdataihub.org/api/generate?${new URLSearchParams(
  {
    title: APP_NAME,
    description: "Show everything behind your work",
    app: SITE_HOST,
  },
)}`;

useSeoMeta({
  ogImage: shareImage,
  titleTemplate: `%s - ${APP_NAME}`,
  twitterCard: "summary_large_image",
  twitterImage: shareImage,
});
</script>

<template>
  <UApp>
    <!-- Every layout gives its main content this ID -->
    <a
      href="#main-content"
      class="bg-inverted text-inverted sr-only z-100 rounded-md px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
    >
      Skip to main content
    </a>

    <!-- Tells screen readers the new page's title after a navigation -->
    <NuxtRouteAnnouncer />

    <NuxtLoadingIndicator />

    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>

    <!-- Opened from anywhere: header, account menu, dashboard, workspaces -->
    <template v-if="loggedIn">
      <ModalNewWorkspace />

      <ModalNewCollection />
    </template>
  </UApp>
</template>
