/**
 * Placeholder view count until an outside analytics tool is wired in. We don't
 * count views ourselves.
 * Deterministic per collection so the number is stable across requests
 * and the same on every page that shows it.
 */
export const fakeViewCount = (collectionId: number) => {
  // Integer hash (mulberry32 step) to spread sequential ids
  let t = (collectionId + 0x6d2b79f5) | 0;

  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

  const random = ((t ^ (t >>> 14)) >>> 0) / 4294967296;

  return Math.floor(50 + random * 4950);
};
