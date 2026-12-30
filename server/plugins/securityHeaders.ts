import { createHash, randomBytes } from "node:crypto";
import type { H3Event } from "h3";

// Scripts in the parts of the page Nuxt and the app write. The app's own markup
// (`body`) is left out on purpose: it holds user content, and a script that got
// in there must not be given the nonce.
const SCRIPT_TAG = /<script(?=[\s>])(?![^>]*\snonce=)/g;

// @nuxt/image puts this on server-rendered images, to notice ones that fail
// before the page is interactive (avatars then show initials). Allowed by its
// hash, so no other inline handler runs
const IMAGE_ERROR_HANDLER_HASH = createHash("sha256")
  .update("this.setAttribute('data-error', 1)")
  .digest("base64");

/**
 * Pages other websites may show in a frame. They only read public data: never
 * put anything there that acts for a signed-in user, or a website could trick
 * people into clicking it.
 */
const isEmbed = (event: H3Event) =>
  getRequestURL(event).pathname.startsWith("/embed/");

/**
 * Content Security Policy for every page. Inline scripts only run with the
 * request's nonce, so injected ones don't.
 *
 * Production only: the dev server's hot reload and devtools need more than this
 * allows.
 */
export default defineNitroPlugin((nitroApp) => {
  // Set for every page by routeRules, which can't leave one route out
  nitroApp.hooks.hook("render:html", (_html, { event }) => {
    if (isEmbed(event)) removeResponseHeader(event, "X-Frame-Options");
  });

  if (import.meta.dev) return;

  nitroApp.hooks.hook("render:html", (html, { event }) => {
    const nonce = randomBytes(16).toString("base64");
    const addNonce = (chunk: string) =>
      chunk.replace(SCRIPT_TAG, `<script nonce="${nonce}"`);

    html.head = html.head.map(addNonce);
    html.bodyPrepend = html.bodyPrepend.map(addNonce);
    html.bodyAppend = html.bodyAppend.map(addNonce);

    setResponseHeader(
      event,
      "Content-Security-Policy",
      [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}'`,
        `script-src-attr 'unsafe-hashes' 'sha256-${IMAGE_ERROR_HANDLER_HASH}'`,
        // Vue style bindings and Nuxt UI write inline styles
        "style-src 'self' 'unsafe-inline'",
        // Avatars, partner logos and images in Markdown come from anywhere
        "img-src 'self' https: data: blob:",
        "font-src 'self' data:",
        // Icons missing from the bundle are fetched from Iconify
        "connect-src 'self' https://api.iconify.design",
        // The share tab previews the embed page
        "frame-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        `frame-ancestors ${isEmbed(event) ? "*" : "'self'"}`,
      ].join("; "),
    );
  });
});
