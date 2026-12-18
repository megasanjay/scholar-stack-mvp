<script setup lang="ts">
import type { RouteLocationNormalized } from "vue-router";

/*
 * Wraps a page outlet and shows the next page's skeleton (`skeleton` in its
 * definePageMeta) while that page loads. Pages await their data in setup, so
 * until it arrives Nuxt keeps the previous page on screen; this covers it.
 */
const props = defineProps<{
  /** Wraps the <NuxtPage> of a parent page, not the one in a layout */
  nested?: boolean;
}>();

// Fast navigations go straight to the page, without a flash of skeleton
const SHOW_DELAY = 120;

const nuxtApp = useNuxtApp();
const router = useRouter();

const variant = ref<SkeletonVariant>();
const revealed = ref(false);

// The page on screen. The router's current route is already the next page while
// that page loads.
let settled: RouteLocationNormalized = router.currentRoute.value;
let inFlight: RouteLocationNormalized | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

const ownLayout = settled.meta.layout;

const skeletonFor = (to: RouteLocationNormalized) => {
  if (to.path === settled.path) return;

  // Moving between children of one parent page leaves the parent on screen, so
  // the boundary inside the parent handles it
  const keepsParent =
    to.matched.length > 1 &&
    to.matched[0] === settled.matched[0] &&
    JSON.stringify(to.params) === JSON.stringify(settled.params);

  if (keepsParent !== props.nested) return;

  return to.matched[props.nested ? 1 : 0]?.meta.skeleton as
    SkeletonVariant | undefined;
};

const show = (next: SkeletonVariant) => {
  variant.value = next;
  revealed.value = true;
  window.scrollTo({ behavior: "instant", top: 0 });
};

const reset = () => {
  clearTimeout(timer);
  variant.value = undefined;
};

if (import.meta.client) {
  const cleanups = [
    router.beforeEach((to) => {
      inFlight = to;
      clearTimeout(timer);

      const next = skeletonFor(to);

      if (next && variant.value) {
        variant.value = next;
      } else if (next) {
        timer = setTimeout(() => show(next), SHOW_DELAY);
      } else if (to.meta.layout === ownLayout) {
        reset();
      }
    }),
    router.afterEach((to, _from, failure) => {
      if (to !== inFlight) return;

      inFlight = undefined;

      if (failure) reset();
    }),
    router.onError(reset),
    nuxtApp.hook("vue:error", reset),
    nuxtApp.hook("page:loading:end", () => {
      // Also called for a navigation that a newer one replaced
      if (inFlight) return;

      // This layout is about to be replaced: keep covering the old page
      if (router.currentRoute.value.meta.layout !== ownLayout) return;

      settled = router.currentRoute.value;
      reset();
    }),
  ];

  onBeforeUnmount(() => {
    clearTimeout(timer);
    cleanups.forEach((cleanup) => cleanup());
  });
}
</script>

<template>
  <div>
    <div v-if="variant" role="status">
      <span class="sr-only">Loading</span>

      <SkeletonBody v-if="nested" :variant="variant" />

      <SkeletonPage v-else :variant="variant" />
    </div>

    <!-- Not display: none, so the next page can measure itself as it mounts -->
    <div
      :class="{
        'invisible h-0 overflow-hidden': variant,
        'skeleton-reveal': revealed && !variant,
      }"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .skeleton-reveal {
    animation: skeleton-reveal 0.2s ease-out;
  }
}

@keyframes skeleton-reveal {
  from {
    opacity: 0;
  }
}
</style>
