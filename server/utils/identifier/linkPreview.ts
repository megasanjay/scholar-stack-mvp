import { z } from "zod";

const MAX_META_TAGS = 300;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  hellip: "…",
  ldquo: "“",
  lsquo: "‘",
  lt: "<",
  mdash: "—",
  nbsp: " ",
  ndash: "–",
  quot: "\u0022",
  rdquo: "”",
  rsquo: "’",
};

const decodeEntities = (value: string) =>
  value.replace(
    /&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi,
    (entity: string, decimal?: string, hex?: string, name?: string): string => {
      if (name) return NAMED_ENTITIES[name.toLowerCase()] ?? entity;

      const code = decimal ? Number(decimal) : parseInt(hex ?? "", 16);

      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    },
  );

/** One line of plain text, no longer than the field it is for */
const tidy = (value: string, maxLength: number) => {
  const text = value.replace(/\s+/g, " ").trim();

  return text.length > maxLength
    ? `${text.slice(0, maxLength - 1).trimEnd()}…`
    : text;
};

const decodeBody = (body: Buffer, contentType: string) => {
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^<>]{0,200}charset=["']?([\w-]+)/i.exec(
      body.subarray(0, 4096).toString("latin1"),
    )?.[1] ??
    "utf-8";

  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    // Not a charset we know
    return body.toString("utf8");
  }
};

/**
 * What a page says about itself in its <head>. The page can be anything, so
 * every pattern here must stay fast on input made to be slow: no tag may
 * contain "<", and the lengths are bounded.
 */
export const readPageDetails = (html: string) => {
  const meta = new Map<string, string>();
  let tags = 0;

  for (const [tag] of html.matchAll(/<meta\s[^<>]{0,4000}>/gi)) {
    tags += 1;

    if (tags > MAX_META_TAGS) break;

    const attributes = new Map<string, string>();

    for (const [, name = "", double, single] of tag.matchAll(
      /(?<![\w:-])([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    )) {
      attributes.set(name.toLowerCase(), double ?? single ?? "");
    }

    const key = (
      attributes.get("property") ??
      attributes.get("name") ??
      ""
    ).toLowerCase();
    const content = decodeEntities(attributes.get("content") ?? "").trim();

    // The first one counts, as for the sites that show link previews
    if (key && content && !meta.has(key)) meta.set(key, content);
  }

  const title = /<title(?:\s[^<>]{0,500})?>([^<]{0,2000})/i.exec(html)?.[1];

  return {
    title:
      meta.get("og:title") ??
      meta.get("twitter:title") ??
      decodeEntities(title ?? ""),
    description:
      meta.get("og:description") ??
      meta.get("description") ??
      meta.get("twitter:description") ??
      "",
    type: meta.get("og:type")?.toLowerCase() ?? "",
  };
};

const PAGE_TYPES: [RegExp, string][] = [
  [/^article$/, "Text"],
  [/^video/, "Audiovisual"],
  [/^music/, "Sound"],
  [/^books?(?:\.book)?$/, "Book"],
];

// What doi.org calls the kinds of work, in the CSL and Crossref vocabularies
const DOI_TYPES: Record<string, string> = {
  article: "Preprint",
  "article-journal": "JournalArticle",
  "book-chapter": "BookChapter",
  book: "Book",
  chapter: "BookChapter",
  dataset: "Dataset",
  dissertation: "Dissertation",
  "journal-article": "JournalArticle",
  monograph: "Book",
  "paper-conference": "ConferencePaper",
  "posted-content": "Preprint",
  "proceedings-article": "ConferencePaper",
  report: "Report",
  software: "Software",
  thesis: "Dissertation",
};

const doiRecordSchema = z.object({
  title: z.union([z.string(), z.array(z.string())]).optional(),
  abstract: z.string().optional(),
  type: z.string().optional(),
});

const previewDoi = async (doi: string) => {
  const response = await fetchPublic(
    `https://doi.org/${encodeURIComponent(doi)}`,
    "application/vnd.citationstyles.csl+json",
  );

  if (!response) return null;

  let json: unknown;

  try {
    json = JSON.parse(response.body.toString("utf8"));
  } catch {
    return null;
  }

  const record = doiRecordSchema.safeParse(json);

  if (!record.success) return null;

  const { title = "", abstract = "", type = "" } = record.data;

  // Titles and abstracts can have markup in them, such as <i> and <jats:p>
  const plain = (value: string) =>
    decodeEntities(value.replace(/<[^<>]{0,500}>/g, " "));

  return {
    title: plain(Array.isArray(title) ? (title[0] ?? "") : title),
    description: plain(abstract).replace(/^\s*Abstract\s+/i, ""),
    resourceType: DOI_TYPES[type],
  };
};

const previewPage = async (link: string) => {
  const response = await fetchPublic(link, "text/html,application/xhtml+xml");

  if (!response || !/html/i.test(response.contentType)) return null;

  const { title, description, type } = readPageDetails(
    decodeBody(response.body, response.contentType),
  );

  return {
    title,
    description,
    resourceType: PAGE_TYPES.find(([pattern]) => pattern.test(type))?.[1],
  };
};

const lookUp = (identifierType: string, identifier: string) => {
  switch (identifierType) {
    case "arxiv":
      // Every arXiv paper has a DOI, which covers all of its versions
      return previewDoi(`10.48550/arXiv.${identifier.replace(/v\d+$/, "")}`);
    case "doi":
      return previewDoi(identifier);
    case "url":
      return previewPage(identifier);
    default:
      return null;
  }
};

/** The title, description and kind of what an identifier points to */
export default async function linkPreview(
  identifierType: string,
  identifier: string,
): Promise<LinkPreview> {
  const found = await lookUp(identifierType, identifier);

  return {
    title: tidy(found?.title ?? "", MAX_RESOURCE_TITLE_LENGTH),
    description: tidy(
      found?.description ?? "",
      MAX_RESOURCE_DESCRIPTION_LENGTH,
    ),
    resourceType: found?.resourceType ?? null,
  };
}
