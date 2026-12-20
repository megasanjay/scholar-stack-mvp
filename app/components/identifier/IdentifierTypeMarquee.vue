<script setup lang="ts">
import {
  useElementHover,
  useElementVisibility,
  usePreferredReducedMotion,
  useRafFn,
} from "@vueuse/core";

/**
 * Moves the identifier types past, left to right. There are hundreds, so only
 * the cards in view are on the page, unlike with Vue3Marquee: when one leaves on
 * the right, the next is added on the left.
 */

const props = defineProps<{
  /** Labels to leave out, because they are shown elsewhere */
  exclude?: string[];
  paused?: boolean;
}>();

/** Enough to fill the page's widest container, plus one that is on its way in */
const CARDS = 16;
const PIXELS_PER_SECOND = 40;

const { data } = useLazyFetch("/api/discover/identifier-types", {
  // Never a copy the browser saved, which may be from before an update
  cache: "no-cache",
  server: false,
});

// In a new order on each visit, since nobody stays for the whole list
const types = computed(() =>
  (data.value ?? [])
    // URL is not from a repository, which is what the cards are there to show
    .filter(
      ({ label, value }) => value !== "url" && !props.exclude?.includes(label),
    )
    .map((type) => ({ order: Math.random(), type }))
    .sort((a, b) => a.order - b.order)
    .map(({ type }) => type),
);

const position = ref(0);

const cards = computed(() => {
  const { length } = types.value;

  return Array.from(
    { length: Math.min(CARDS, length) },
    (_, index) => types.value[(position.value + index) % length]!,
  ).reverse();
});

const container = useTemplateRef<HTMLElement>("container");
const strip = useTemplateRef<HTMLElement>("strip");

const hovered = useElementHover(container);
const visible = useElementVisibility(container);
const reducedMotion = usePreferredReducedMotion();

let offset = 0;

useRafFn(async ({ delta }) => {
  const last = strip.value?.lastElementChild as HTMLElement | null | undefined;

  if (
    !last ||
    props.paused ||
    hovered.value ||
    !visible.value ||
    reducedMotion.value === "reduce"
  ) {
    return;
  }

  // Frames stop in a background tab, so the first one back can be very late
  offset += (Math.min(delta, 100) / 1000) * PIXELS_PER_SECOND;

  if (offset >= last.offsetWidth) {
    offset -= last.offsetWidth;
    position.value = (position.value + 1) % types.value.length;

    // Swap the cards before moving the strip back, in the same frame
    await nextTick();
  }

  if (strip.value) strip.value.style.transform = `translateX(${offset}px)`;
});
</script>

<template>
  <div ref="container" class="flex h-18 justify-end overflow-hidden">
    <div ref="strip" class="flex shrink-0 will-change-transform">
      <!-- Padding, not a gap or margin, so a card's width includes its space -->
      <div v-for="type in cards" :key="type.label" class="shrink-0 px-2">
        <IdentifierTypeCard
          :example="type.example"
          :icon="type.icon"
          :label="type.label"
          :resource-type="type.resourceType"
        />
      </div>
    </div>
  </div>
</template>
