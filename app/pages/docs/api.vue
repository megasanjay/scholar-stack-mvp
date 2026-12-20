<script setup lang="ts">
definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "API",
  description:
    "Read published SciConnect collections from your own scripts and agents, and try each endpoint.",
});

const apiEndpoints = [
  {
    path: "/api/v1/collections",
    description:
      "Search the catalog. Filter with q, type, keyword, license and org; page with page and pageSize.",
  },
  {
    path: "/api/v1/collections/{id}",
    description: "A published version, with its resources and relations.",
  },
  {
    path: "/api/v1/collections/{id}/datacite",
    description: "The same version as a DataCite JSON record.",
  },
  {
    path: "/api/v1/collections/{id}/datacite.xml",
    description: "The same DataCite record as XML.",
  },
  {
    path: "/api/v1/collections/{id}/ro-crate",
    description: "The same version as RO-Crate 1.3 linked data.",
  },
];

const apiExampleUrl =
  "https://sciconnect.io/api/v1/collections?q=climate&pageSize=10";
// Quoted, because & means something else in a shell
const apiExample = `curl "${apiExampleUrl}"`;
</script>

<template>
  <UContainer class="max-w-5xl py-10 sm:py-14">
    <UButton
      to="/docs"
      label="Docs"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="link"
      class="mb-4 px-0"
    />

    <div class="flex flex-wrap items-start justify-between gap-4">
      <h1
        class="text-highlighted text-4xl font-bold tracking-tight sm:text-5xl"
      >
        API
      </h1>

      <UButton
        to="/api/v1/openapi.json"
        external
        target="_blank"
        color="neutral"
        variant="outline"
        icon="i-lucide-file-json"
      >
        OpenAPI description
      </UButton>
    </div>

    <p class="text-muted mt-4 text-lg">
      Scripts and agents can read every published collection, without an account
      or a token. Drafts and private collections aren't included.
    </p>

    <div class="mt-14 space-y-14">
      <DocsSection id="endpoints" title="Endpoints" icon="i-lucide-list">
        <ul
          class="border-default divide-default divide-y overflow-hidden rounded-xl border"
        >
          <li
            v-for="endpoint in apiEndpoints"
            :key="endpoint.path"
            class="px-5 py-4"
          >
            <div class="flex items-start gap-3">
              <UBadge
                label="GET"
                color="success"
                variant="subtle"
                size="sm"
                class="font-mono"
              />

              <code
                class="text-highlighted min-w-0 text-sm font-medium wrap-anywhere"
              >
                {{ endpoint.path }}
              </code>
            </div>

            <p class="text-muted mt-2 text-sm leading-6">
              {{ endpoint.description }}
            </p>
          </li>
        </ul>

        <DocsText>
          An id is the last part of a collection's public link: one starting
          with c is always the latest version, and one starting with v never
          changes version. It isn't the version's name, such as 2026.38.0. For
          example:
        </DocsText>

        <DocsCode
          label="Search the catalog"
          icon="i-lucide-terminal"
          :code="apiExample"
        />

        <DocsText>
          You can make 120 requests a minute. Past that, wait for the number of
          seconds in the Retry-After header. Collection pages also carry
          schema.org metadata and link to these records.
        </DocsText>
      </DocsSection>

      <USeparator type="dashed" />

      <DocsSection id="try-it" title="Try it" icon="i-lucide-play">
        <DocsText>
          Send a request and see the answer. These requests only read published
          collections, so they can't change anything.
        </DocsText>

        <ApiExplorer />
      </DocsSection>
    </div>
  </UContainer>
</template>
