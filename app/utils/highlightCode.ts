import type { HighlighterCore } from "shiki/core";

export interface CodePart {
  style?: Record<string, string>;
  text: string;
}

export type CodeLanguage = "bash" | "json" | "xml";

let highlighter: Promise<HighlighterCore> | undefined;

// Loaded on first use, with only the languages the API returns and the docs
// show. The JavaScript engine is used because the Content Security Policy blocks
// WebAssembly
const loadHighlighter = async () => {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] =
    await Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
    ]);

  return createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    langs: [
      import("shiki/langs/bash.mjs"),
      import("shiki/langs/json.mjs"),
      import("shiki/langs/xml.mjs"),
    ],
    themes: [
      import("shiki/themes/github-light-default.mjs"),
      import("shiki/themes/github-dark-default.mjs"),
    ],
  });
};

/**
 * Splits code into colored parts, to render as text rather than as HTML. Each
 * part's style sets `--shiki-light` and `--shiki-dark`. Gives the code back
 * uncolored if the highlighter can't load.
 */
export const highlightCode = async (
  code: string,
  lang: CodeLanguage,
): Promise<CodePart[]> => {
  try {
    highlighter ??= loadHighlighter();

    const { tokens } = (await highlighter).codeToTokens(code, {
      defaultColor: false,
      lang,
      themes: { dark: "github-dark-default", light: "github-light-default" },
    });

    return tokens.flatMap((line, index) => [
      ...(index ? [{ text: "\n" }] : []),
      ...line.map(({ content, htmlStyle }) => ({
        style: htmlStyle,
        text: content,
      })),
    ]);
  } catch {
    // Try loading it again next time
    highlighter = undefined;

    return [{ text: code }];
  }
};
