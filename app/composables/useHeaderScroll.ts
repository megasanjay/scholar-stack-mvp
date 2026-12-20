import { useWindowScroll } from "@vueuse/core";

// Ignores the small movements of a resting finger or trackpad
const MIN_MOVE = 8;

// On a page that scrolls less than this, hiding the header makes no real room
const MIN_SCROLLABLE = 128;

/**
 * Hides the sticky page header while scrolling down, and brings it back as
 * soon as the reader scrolls up.
 */
export default function useHeaderScroll() {
  // Shared, so that sticky content can sit below the header while it shows
  const isHidden = useState("header-hidden", () => false);
  const isAtTop = ref(true);

  const { y } = useWindowScroll();
  let turnedAt = 0;

  watch(y, (value) => {
    const { clientHeight, scrollHeight } = document.documentElement;
    // Safari scrolls past the end and bounces back, which isn't scrolling up
    const scrollable = Math.max(scrollHeight - clientHeight, 0);
    const position = Math.min(Math.max(value, 0), scrollable);

    isAtTop.value = position === 0;

    if (position < MIN_MOVE || scrollable < MIN_SCROLLABLE) {
      isHidden.value = false;
      turnedAt = position;
    } else if (Math.abs(position - turnedAt) >= MIN_MOVE) {
      isHidden.value = position > turnedAt;
      turnedAt = position;
    }
  });

  return { isAtTop, isHidden };
}
