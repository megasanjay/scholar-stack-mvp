// Keywords are typed freely by authors, so the catalog ignores their letter case
export const isSameKeyword = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase();

export const includesKeyword = (keywords: string[], keyword: string) =>
  keywords.some((item) => isSameKeyword(item, keyword));
