import type { MDCNode, MDCRoot } from "@nuxtjs/mdc";

/**
 * Keeps only plain Markdown output from a parsed document. Descriptions and
 * changelogs are written by users and shown on public pages, and Markdown can
 * carry raw HTML: an iframe or form could imitate a sign-in page, a style tag
 * could restyle the site, and a meta tag could send visitors elsewhere.
 *
 * Everything here is an allowlist, so anything unknown is removed.
 */

const ALLOWED_TAGS = new Set(
  (
    "a abbr b blockquote br caption code dd del details div dl dt em " +
    "figcaption figure h1 h2 h3 h4 h5 h6 hr i img input ins kbd li mark ol p " +
    "pre q s samp section small span strong sub summary sup table tbody td " +
    "tfoot th thead tr u ul var"
  ).split(" "),
);

// Removed with everything inside. Other unknown tags leave their text behind
const DROPPED_TAGS = new Set(
  (
    "audio canvas embed iframe math noscript object script select style svg " +
    "textarea title video"
  ).split(" "),
);

// Safe on every tag. Footnotes use the aria ones
const COMMON_ATTRIBUTES = ["ariaDescribedBy", "ariaLabel", "title"];

const TAG_ATTRIBUTES: Record<string, string[]> = {
  img: ["alt", "height", "width"],
  ol: ["start"],
  td: ["align", "colSpan", "rowSpan"],
  th: ["align", "colSpan", "rowSpan"],
};

// Classes the parser adds itself. Any other could pull in a Tailwind utility,
// such as `fixed inset-0` to cover the page
const ALLOWED_CLASSES = new Set([
  "contains-task-list",
  "data-footnote-backref",
  "footnotes",
  "sr-only",
  "task-list-item",
]);

/**
 * The URL if it uses one of `protocols` or is relative to this site. Parsed
 * the way a browser does, so "java\tscript:" is caught too.
 */
const safeUrl = (value: unknown, protocols: string[]) => {
  if (typeof value !== "string") return undefined;

  try {
    const { protocol } = new URL(value, "https://relative.invalid");

    return protocols.includes(protocol) ? value : undefined;
  } catch {
    return undefined;
  }
};

const sanitizeProps = (tag: string, props: Record<string, unknown>) => {
  const safe: Record<string, unknown> = {};

  for (const name of [...COMMON_ATTRIBUTES, ...(TAG_ATTRIBUTES[tag] ?? [])]) {
    const value = props[name];

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      (Array.isArray(value) && value.every((item) => typeof item === "string"))
    ) {
      safe[name] = value;
    }
  }

  const classes = [props.className]
    .flat()
    .filter(
      (name): name is string =>
        typeof name === "string" &&
        (ALLOWED_CLASSES.has(name) || /^language-[\w+#.-]+$/.test(name)),
    );

  if (classes.length) safe.className = classes;

  // Only footnote ids: others could shadow elements that scripts look up, such
  // as Nuxt's own __NUXT_DATA__
  if (
    typeof props.id === "string" &&
    /^(?:user-content-fn(?:ref)?-.+|footnote-label)$/.test(props.id)
  ) {
    safe.id = props.id;
  }

  if (tag === "a") {
    const href = safeUrl(props.href, ["http:", "https:", "mailto:"]);

    if (href !== undefined) {
      safe.href = href;

      if (isSafeHttpUrl(href)) safe.rel = ["nofollow"];
    }
  }

  if (tag === "img") {
    const src = safeUrl(props.src, ["http:", "https:"]);

    if (src !== undefined) safe.src = src;
  }

  // Task list checkboxes are the only inputs
  if (tag === "input") {
    safe.type = "checkbox";
    safe.disabled = true;
    safe.checked = props.checked === true;
  }

  return safe;
};

const sanitizeNodes = (nodes: MDCNode[]): MDCNode[] =>
  nodes.flatMap((node): MDCNode[] => {
    if (node.type === "text") {
      return [{ type: "text", value: String(node.value ?? "") }];
    }

    if (node.type !== "element" || typeof node.tag !== "string") return [];

    const tag = node.tag.toLowerCase();

    if (DROPPED_TAGS.has(tag)) return [];

    const props = node.props ?? {};

    if (tag === "input" && props.type !== "checkbox") return [];

    const children = sanitizeNodes(node.children ?? []);

    return ALLOWED_TAGS.has(tag)
      ? [{ children, props: sanitizeProps(tag, props), tag, type: "element" }]
      : children;
  });

/** A copy of a parsed Markdown body with only safe tags and attributes */
export const sanitizeMarkdown = (body: MDCRoot): MDCRoot => ({
  children: sanitizeNodes(body.children ?? []),
  type: "root",
});
