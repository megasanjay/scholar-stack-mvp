// Registries put markup in titles, such as <i>E. coli</i>
const wordsOf = (title: string) =>
  title
    .replace(/<[^>]*>/g, "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];

/** Words too short to tell titles apart, such as "of" and "in" */
const MIN_WORD_LENGTH = 4;

/**
 * Whether two titles are likely of the same work. Forgives case, punctuation,
 * markup, a left out subtitle and small edits. True when either has no words.
 */
export const titlesMatch = (a: string, b: string): boolean => {
  const [wordsA, wordsB] = [wordsOf(a), wordsOf(b)];
  const [textA, textB] = [wordsA.join(""), wordsB.join("")];

  if (textA.includes(textB) || textB.includes(textA)) {
    return true;
  }

  const longWords = (words: string[]) =>
    new Set(words.filter((word) => word.length >= MIN_WORD_LENGTH));

  const [setA, setB] = [longWords(wordsA), longWords(wordsB)];
  const shared = [...setA].filter((word) => setB.has(word)).length;

  return shared > 0 && shared / Math.min(setA.size, setB.size) >= 0.5;
};
