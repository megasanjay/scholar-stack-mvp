import { useEventListener } from "@vueuse/core";

// A section counts as current once its top is this close to the window's top.
// Must be more than the sections' scroll margin, so a link selects its own
const OFFSET = 160;

/** The id of the section being read, for highlighting it in a menu. */
export default function useCurrentSection(ids: string[]) {
  const currentId = ref(ids[0]);

  const update = () => {
    const { clientHeight, scrollHeight } = document.documentElement;

    // The last section can be too short to ever reach the top
    if (
      window.scrollY > 0 &&
      window.scrollY + clientHeight >= scrollHeight - 2
    ) {
      currentId.value = ids.at(-1);

      return;
    }

    currentId.value =
      ids.findLast((id) => {
        const element = document.getElementById(id);

        return !!element && element.getBoundingClientRect().top <= OFFSET;
      }) ?? ids[0];
  };

  onMounted(update);
  useEventListener("scroll", update, { passive: true });
  useEventListener("resize", update, { passive: true });

  return currentId;
}
