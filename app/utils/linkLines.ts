export interface PastedLink {
  identifier: string;
  identifierType: string;
}

/** Without the punctuation that follows a link in running text */
const trimLinkEnd = (link: string) => {
  let end = link.replace(/[.,;:!?'"\]>]+$/, "");

  // A bracket is only part of the link if it was opened there
  while (end.endsWith(")") && end.split(")").length > end.split("(").length) {
    end = end.slice(0, -1).replace(/[.,;:!?'"\]>]+$/, "");
  }

  return end;
};

const fromLine = (line: string): PastedLink[] => {
  const whole = /\s/.test(line) ? null : detectIdentifier(line);

  if (whole) return [whole];

  // Show notes and reference lists have text around their links
  const links = line.match(/https?:\/\/[^\s<>]+/gi) ?? [];

  if (links.length > 0) {
    return links.flatMap((link) => detectIdentifier(trimLinkEnd(link)) ?? []);
  }

  const doi = cleanIdentifier("doi", line);
  const detected = detectIdentifier(doi);

  return detected ? [detected] : [];
};

/** What two spellings of one identifier have in common */
export const linkKey = ({ identifier, identifierType }: PastedLink) =>
  `${identifierType}:${normalizeIdentifier(identifierType, identifier).toLowerCase()}`;

/**
 * Find the links and identifiers in pasted text, once each and in order.
 * @returns the links, and the lines that had none
 */
export const parseLinkLines = (text: string) => {
  const links = new Map<string, PastedLink>();
  const unreadable: string[] = [];

  for (const raw of text.split(/\r?\n/)) {
    // List markers: "-", "*", "•", "1." and "1)"
    const line = raw.trim().replace(/^(?:[-*•]|\d{1,3}[.)])\s+/, "");

    if (!line) continue;

    const found = fromLine(line);

    if (found.length === 0) unreadable.push(line);

    for (const link of found) {
      const key = linkKey(link);

      if (!links.has(key)) links.set(key, link);
    }
  }

  return { links: [...links.values()], unreadable };
};
