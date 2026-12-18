// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  // Hot reloading a page inside an out-in transition crashes Vue
  $development: { app: { pageTransition: false } },

  app: {
    head: {
      title: "SciConnect",
      meta: [
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1",
        },
      ],
    },
    layoutTransition: { name: "layout", mode: "out-in" },
    pageTransition: { name: "page", mode: "out-in" },
  },
  compatibilityDate: "2025-01-16",
  css: ["~/assets/css/main.css"],
  devtools: { enabled: true },

  modules: [
    "@nuxt/ui",
    "nuxt-auth-utils",
    "dayjs-nuxt",
    "@pinia/nuxt",
    "@nuxt/image",
    "@nuxt/eslint",
    "@nuxtjs/mdc",
    "nuxt-schema-org",
  ],

  // Renders user-written Markdown (descriptions, changelogs)
  mdc: {
    // Render plain HTML tags, styled by Tailwind Typography (`prose`), not
    // Nuxt UI's Prose components
    components: { prose: false },
    // Plain headings, as marked rendered them: no anchor links
    headings: { anchorLinks: false },
    highlight: false,
  },

  runtimeConfig: {
    // Sign in with ORCID. Register the app at https://orcid.org/developer-tools
    // (or https://sandbox.orcid.org/developer-tools for testing, with
    // NUXT_ORCID_ENDPOINT set to match), with <site>/api/auth/orcid as its
    // redirect URI. The ORCID buttons are hidden until the client ID and secret
    // are set.
    orcid: {
      clientId: "", // NUXT_ORCID_CLIENT_ID
      clientSecret: "", // NUXT_ORCID_CLIENT_SECRET
      endpoint: "https://orcid.org", // NUXT_ORCID_ENDPOINT
      // Only needed when the app can't work out its own public URL, such as
      // behind some proxies. The full URL of /api/auth/orcid.
      redirectUri: "", // NUXT_ORCID_REDIRECT_URI
    },
    // Set NUXT_TRUST_PROXY=true only when running behind a reverse proxy that
    // sets X-Forwarded-For, so rate limiting sees the real client IP
    trustProxy: false,
  },

  // JSON-LD structured data (WebSite, WebPage, Organization) on every page
  schemaOrg: {
    identity: {
      type: "Organization",
      name: "SciConnect",
      logo: "/logo/logo.svg",
      sameAs: ["https://github.com/fairdataihub/sciconnect"],
      url: "https://sciconnect.io",
    },
  },

  // Used by nuxt-schema-org to build absolute URLs. Override per environment
  // with NUXT_SITE_URL.
  site: {
    name: "SciConnect",
    url: "https://sciconnect.io",
  },
  vite: {
    optimizeDeps: {
      include: [
        "@vue/devtools-core",
        "@vue/devtools-kit",
        "dayjs", // CJS
        "dayjs/plugin/updateLocale", // CJS
        "dayjs/plugin/relativeTime", // CJS
        "dayjs/plugin/utc", // CJS
      ],
    },
    server: {
      hmr: {
        overlay: false,
      },
    },
  },
});
