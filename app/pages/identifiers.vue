<script setup lang="ts">
import { useDebounceFn } from "@vueuse/core";

definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Identifier types",
  description: `Search the types of identifier you can use on ${APP_NAME}, from books and web pages to scientific databases, archives and registries.`,
});

const PAGE_SIZE = 48;
const ALL_KINDS = "all";

const route = useRoute();

const { data, error } = await useFetch("/api/discover/identifier-types", {
  // Never a copy the browser saved, which may be from before an update
  cache: "no-cache",
  key: "identifier-types",
});

const types = computed(() => data.value ?? []);

const queryText = (value: unknown) => (typeof value === "string" ? value : "");

const search = ref(queryText(route.query.q));
const kind = ref(queryText(route.query.kind) || ALL_KINDS);
const page = ref(1);

// A label replaces the button's text for screen readers, so it has the choice too
const kindLabel = computed(
  () => kindOptions.value.find(({ value }) => value === kind.value)?.label,
);

const kindOptions = computed(() => {
  const counts = new Map<string, number>();

  for (const type of types.value) {
    counts.set(type.kind, (counts.get(type.kind) ?? 0) + 1);
  }

  return [
    { label: "All kinds", value: ALL_KINDS },
    ...[...counts]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ label: `${name} (${count})`, value: name })),
  ];
});

const matches = computed(() => {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);

  return types.value.filter((type) => {
    if (kind.value !== ALL_KINDS && type.kind !== kind.value) return false;

    const text =
      `${type.label} ${compactIdentifier(type)} ${type.kind} ${type.example}`.toLowerCase();

    return words.every((word) => text.includes(word));
  });
});

const shown = computed(() =>
  matches.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
);

const isFiltered = computed(
  () => !!search.value.trim() || kind.value !== ALL_KINDS,
);

const hostname = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** The example with its prefix, such as geo:GDS1234. A URL has no prefix */
const compactIdentifier = ({
  example,
  value,
}: {
  example: string;
  value: string;
}) =>
  value === "url" || example.toLowerCase().startsWith(`${value}:`.toLowerCase())
    ? example
    : `${value}:${example}`;

const clearFilters = () => {
  search.value = "";
  kind.value = ALL_KINDS;
};

watch([search, kind], () => {
  page.value = 1;
});

// Keep the filters in the URL, so a filtered list can be shared
const updateUrlSoon = useDebounceFn(
  () =>
    navigateTo(
      {
        path: "/identifiers",
        query: {
          kind: kind.value === ALL_KINDS ? undefined : kind.value,
          q: search.value.trim() || undefined,
        },
      },
      { replace: true },
    ),
  350,
);

watch([search, kind], () => updateUrlSoon());

// An update still waiting would bring the reader back from the page they opened
onBeforeRouteLeave(() => updateUrlSoon.cancel());
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Identifier types"
        description="Every type of identifier you can use for a resource or relation, from books and web pages to scientific databases, archives and registries."
        :ui="{ root: 'border-b-0 pb-6', description: 'mt-2 text-base' }"
      />

      <UPageBody class="mt-0 space-y-4">
        <IdentifierCredit />

        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <UInput
            v-model="search"
            icon="i-lucide-search"
            size="lg"
            placeholder="Search by name, prefix or example"
            aria-label="Search identifier types"
            class="flex-1"
          />

          <USelectMenu
            v-model="kind"
            value-key="value"
            :items="kindOptions"
            :search-input="{ placeholder: 'Search kinds...' }"
            size="lg"
            icon="i-lucide-shapes"
            :aria-label="`Filter by kind: ${kindLabel}`"
            class="sm:w-64"
          />
        </div>

        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="We couldn't load the identifier types"
          description="Please try again in a moment."
        />

        <template v-else>
          <div class="flex min-h-8 items-center justify-between gap-3">
            <p class="text-muted text-sm" aria-live="polite">
              {{ matches.length }}
              {{ matches.length === 1 ? "type" : "types" }}
            </p>

            <UButton
              v-if="isFiltered"
              label="Clear filters"
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="sm"
              @click="clearFilters"
            />
          </div>

          <ul
            v-if="shown.length"
            class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <li
              v-for="type in shown"
              :key="type.value"
              class="border-default flex min-w-0 gap-3 rounded-xl border p-4"
            >
              <IconTile
                :icon="type.icon"
                :color="outputFamily(type.resourceType).color.tile"
                size="md"
              />

              <div class="min-w-0 flex-1">
                <!-- One line keeps the cards even. Phones have one column and no
                     hover to show the rest, so names wrap there -->
                <h2
                  class="text-highlighted text-sm font-medium sm:truncate"
                  :title="type.label"
                >
                  {{ type.label }}
                </h2>

                <p class="text-muted text-xs">{{ type.kind }}</p>

                <dl class="mt-2 space-y-1 text-xs">
                  <div class="flex gap-2">
                    <dt class="text-muted w-16 shrink-0">Prefix</dt>

                    <dd class="min-w-0 font-mono break-all">
                      {{ type.value }}
                    </dd>
                  </div>

                  <div class="flex gap-2">
                    <dt class="text-muted w-16 shrink-0">Example</dt>

                    <dd class="flex min-w-0 font-mono">
                      <ULink
                        :to="type.exampleUrl"
                        target="_blank"
                        :title="type.example"
                        :aria-label="`${type.label} example: ${type.example}`"
                        class="text-primary inline-flex max-w-full items-center gap-1 hover:underline"
                      >
                        <span class="truncate">{{ type.example }}</span>

                        <UIcon
                          name="i-lucide-external-link"
                          class="size-3 shrink-0"
                        />
                      </ULink>
                    </dd>
                  </div>

                  <div class="flex gap-2">
                    <dt class="text-muted w-16 shrink-0">Identifier</dt>

                    <dd
                      class="min-w-0 truncate font-mono"
                      :title="compactIdentifier(type)"
                    >
                      {{ compactIdentifier(type) }}
                    </dd>
                  </div>

                  <div class="flex gap-2">
                    <dt class="text-muted w-16 shrink-0">Website</dt>

                    <dd class="flex min-w-0">
                      <ULink
                        v-if="type.websiteUrl"
                        :to="type.websiteUrl"
                        target="_blank"
                        :title="type.websiteUrl"
                        :aria-label="`${type.label} website: ${hostname(type.websiteUrl)}`"
                        class="text-primary inline-flex max-w-full items-center gap-1 hover:underline"
                      >
                        <span class="truncate">
                          {{ hostname(type.websiteUrl) }}
                        </span>

                        <UIcon
                          name="i-lucide-external-link"
                          class="size-3 shrink-0"
                        />
                      </ULink>

                      <span v-else class="text-muted">Not available</span>
                    </dd>
                  </div>
                </dl>
              </div>
            </li>
          </ul>

          <div
            v-else
            class="border-default rounded-xl border border-dashed p-10 text-center"
          >
            <p class="font-medium">No identifier types match</p>

            <p class="text-muted mt-1 text-sm">
              Try another name. If the repository isn't listed, use the output's
              DOI or URL, or
              <ULink to="/feedback" class="text-primary underline"
                >tell us about it</ULink
              >.
            </p>
          </div>

          <div
            v-if="matches.length > PAGE_SIZE"
            class="flex justify-center pt-4"
          >
            <UPagination
              v-model:page="page"
              aria-label="Pages"
              :total="matches.length"
              :items-per-page="PAGE_SIZE"
            />
          </div>

          <p class="text-muted pt-4 text-sm">
            Types that identifiers.org has deprecated aren't shown, nor are
            types whose website has been taken over by someone else. If a
            repository is missing, you can
            <ULink
              to="https://registry.identifiers.org/prefixregistrationrequest"
              target="_blank"
              class="text-primary underline"
              >ask identifiers.org to add it</ULink
            >.
          </p>
        </template>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
