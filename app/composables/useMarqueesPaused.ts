/**
 * Whether the moving rows on the home page are paused. Shared, because the
 * button for it is in the footer. Moving content needs a way to stop it that
 * isn't hovering.
 */
export default function useMarqueesPaused() {
  return useState("marquees-paused", () => false);
}
