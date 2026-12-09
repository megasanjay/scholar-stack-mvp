// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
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
  css: [
    "~/assets/css/main.css",
    "@vue-flow/core/dist/style.css",
    "@vue-flow/core/dist/theme-default.css",
  ],
  devtools: { enabled: true },

  modules: [
    "@nuxt/ui",
    "nuxt-auth-utils",
    "dayjs-nuxt",
    "@pinia/nuxt",
    "@nuxt/image",
    "@nuxt/eslint",
  ],

  runtimeConfig: {
    public: {
      ENABLE_RESOURCES_SUBTYPE: process.env.FLAGS_ENABLE_RESOURCE_SUBTYPE
        ? process.env.FLAGS_ENABLE_RESOURCE_SUBTYPE === "true"
        : false,
    },
    // Set NUXT_TRUST_PROXY=true only when running behind a reverse proxy that
    // sets X-Forwarded-For, so rate limiting sees the real client IP
    trustProxy: false,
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
