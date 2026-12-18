/**
 * A sample number between min and max that stays the same for a seed, so it
 * doesn't change between the server's render and the browser's.
 */
export const mockNumber = (seed: string, min: number, max: number): number => {
  let hash = 0;

  for (const character of seed) {
    hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  }

  return min + (hash % (max - min + 1));
};
