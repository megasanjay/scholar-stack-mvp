<script setup lang="ts">
import type { NuxtError } from "#app";
import notFoundAnimation from "@/assets/lottie/notFoundAnimation.json";

const props = defineProps<{ error: NuxtError }>();

const { loggedIn } = useUserSession();

// Paused with the button in the footer
const animationsPaused = useMarqueesPaused();

const isNotFound = computed(() => props.error.statusCode === 404);

// Set by the collection page
const isCollectionNotFound = computed(
  () =>
    isNotFound.value && props.error.statusMessage === "Collection not found",
);

const content = computed(() => {
  if (isCollectionNotFound.value) {
    return {
      title: "We can't find that collection",
      description:
        "It may be private or not published yet, or the link may be mistyped. Try searching the catalog instead.",
      pageTitle: "Collection not found",
    };
  }

  if (isNotFound.value) {
    return {
      title: "We can't find that page",
      description:
        "The link may be mistyped, or the page may have been moved or removed. Try searching the catalog instead.",
      pageTitle: "Page not found",
    };
  }

  return {
    title: "Something went wrong",
    description:
      "This page couldn't be loaded. Try again, and if it keeps happening, let us know.",
    pageTitle: "Something went wrong",
  };
});

// app.vue, which sets these elsewhere, isn't on this page
useHead({
  title: () => `${content.value.pageTitle} - SciConnect`,
  htmlAttrs: { lang: "en" },
});

const links = computed(() => [
  loggedIn.value
    ? {
        label: "Go to dashboard",
        icon: "i-lucide-layout-dashboard",
        to: "/dashboard",
      }
    : { label: "Go to home page", icon: "i-lucide-house", to: "/" },
  {
    label: "Report a problem",
    icon: "i-lucide-message-square",
    to: "/feedback",
  },
]);

const search = ref("");

const searchCatalog = () => {
  const q = search.value.trim();

  return navigateTo({ path: "/view", query: q ? { q } : {} });
};

const reload = () => window.location.reload();
</script>

<template>
  <UApp>
    <a
      href="#main-content"
      class="bg-inverted text-inverted sr-only z-100 rounded-md px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
    >
      Skip to main content
    </a>

    <NuxtLayout name="public">
      <div class="relative isolate flex flex-1 items-center overflow-hidden">
        <!-- Clear in the middle: the figure in the animation has no fill, so
             anything behind it shows through -->
        <div
          class="absolute inset-0 -z-10 bg-[radial-gradient(var(--ui-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_center,transparent_35%,black_75%)] [background-size:22px_22px]"
          aria-hidden="true"
        />

        <!-- Too close to the text on small screens -->
        <PictureLostNetwork
          :paused="animationsPaused"
          class="absolute inset-0 -z-10 hidden xl:block"
        />

        <UContainer class="flex flex-col items-center py-5 text-center">
          <!-- Sized here so the text doesn't jump when the animation loads -->
          <div
            v-if="isNotFound"
            class="-my-4 size-56 motion-reduce:hidden sm:size-72"
            aria-hidden="true"
          >
            <ClientOnly>
              <!-- The drawing is black, so it is inverted in dark mode. The hue
                   rotation keeps its pink pink -->
              <Vue3Lottie
                class="dark:hue-rotate-180 dark:invert"
                :animation-data="notFoundAnimation"
                :pause-animation="animationsPaused"
              />
            </ClientOnly>
          </div>

          <p
            class="bg-gradient-to-r from-amber-600 to-pink-600 bg-clip-text text-sm font-semibold text-transparent dark:from-amber-400 dark:to-pink-400"
          >
            Error {{ error.statusCode }}
          </p>

          <h1
            class="text-highlighted mt-3 text-4xl font-bold tracking-tight text-balance sm:text-5xl"
          >
            {{ content.title }}
          </h1>

          <p class="text-muted mt-4 max-w-xl text-lg text-pretty">
            {{ content.description }}
          </p>

          <form
            v-if="isNotFound"
            role="search"
            class="mt-8 w-full max-w-lg"
            @submit.prevent="searchCatalog"
          >
            <UInput
              v-model="search"
              icon="i-lucide-search"
              size="xl"
              placeholder="Search collections"
              aria-label="Search the catalog"
              :ui="{
                base: 'rounded-full py-3.5 ps-12 pe-28 shadow-sm',
                leading: 'ps-5',
                trailing: 'pe-1.5',
              }"
            >
              <template #trailing>
                <UButton
                  type="submit"
                  label="Search"
                  class="rounded-full px-5"
                />
              </template>
            </UInput>
          </form>

          <UButton
            v-else
            label="Try again"
            icon="i-lucide-refresh-cw"
            size="xl"
            class="mt-8 rounded-full px-6"
            @click="reload"
          />

          <nav
            aria-label="Other places to go"
            class="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3"
          >
            <NuxtLink
              v-for="link in links"
              :key="link.to"
              :to="link.to"
              class="text-muted hover:text-highlighted inline-flex items-center gap-2 text-sm font-medium transition-colors"
            >
              <UIcon :name="link.icon" class="size-4" />

              {{ link.label }}
            </NuxtLink>
          </nav>
        </UContainer>
      </div>
    </NuxtLayout>

    <!-- The account menu in the header opens this -->
    <ModalNewCollection v-if="loggedIn" />
  </UApp>
</template>
