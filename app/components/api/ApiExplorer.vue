<script setup lang="ts">
interface Parameter {
  name: string;
  description: string;
  in: string;
  required?: boolean;
  schema: {
    default?: number | string;
    enum?: string[];
    example?: string;
    maximum?: number;
    minimum?: number;
    type?: string;
  };
}

interface Operation {
  operationId: string;
  parameters: Parameter[];
  summary: string;
}

interface OpenApiDocument {
  paths: Record<string, { get?: Operation }>;
}

// A large collection would make the page slow
const MAX_SHOWN = 50_000;

const { data: spec, error: specError } = useFetch<OpenApiDocument>(
  "/api/v1/openapi.json",
  { lazy: true, server: false },
);

// GET only, so trying an endpoint can never change anything
const endpoints = computed(() =>
  Object.entries(spec.value?.paths ?? {}).flatMap(([path, { get }]) =>
    get ? [{ ...get, label: path, value: path }] : [],
  ),
);

const selectedPath = ref("/api/v1/collections");
const endpoint = computed(() =>
  endpoints.value.find(({ value }) => value === selectedPath.value),
);

const textValues = ref<Record<string, number | string | undefined>>({});
const listValues = ref<Record<string, string[]>>({});

const wrap = ref(true);
const sending = ref(false);
const failed = ref(false);
const result = ref<{
  isCut: boolean;
  ok: boolean;
  parts: CodePart[];
  status: string;
  url: string;
} | null>(null);

const textValue = (name: string) => String(textValues.value[name] ?? "").trim();

const requestUrl = computed(() => {
  let path = selectedPath.value;
  const query = new URLSearchParams();

  for (const { name, in: location, schema } of endpoint.value?.parameters ??
    []) {
    if (location === "path") {
      const value = textValue(name);

      if (value) path = path.replace(`{${name}}`, encodeURIComponent(value));
    } else if (schema.type === "array") {
      for (const value of listValues.value[name] ?? []) {
        query.append(name, value);
      }
    } else if (textValue(name)) {
      query.set(name, textValue(name));
    }
  }

  const search = query.toString();

  return search ? `${path}?${search}` : path;
});

const canSend = computed(
  () =>
    !!endpoint.value &&
    endpoint.value.parameters.every(
      ({ name, required }) => !required || textValue(name),
    ),
);

// Descriptions are Markdown, but only ever use it for code
const plainText = (markdown: string) => markdown.replaceAll("`", "");

const clearResult = () => {
  failed.value = false;
  result.value = null;
};

watch(selectedPath, clearResult);

const formatJson = (body: string) => {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
};

const send = async () => {
  if (!canSend.value || sending.value) return;

  clearResult();
  sending.value = true;

  try {
    // Without cookies, to get what any script would
    const url = requestUrl.value;
    const response = await fetch(url, { credentials: "omit" });
    const isJson = !!response.headers.get("Content-Type")?.includes("json");
    const text = await response.text();
    const body = isJson ? formatJson(text) : text;

    result.value = {
      isCut: body.length > MAX_SHOWN,
      ok: response.ok,
      parts: await highlightCode(
        body.slice(0, MAX_SHOWN),
        isJson ? "json" : "xml",
      ),
      status: `${response.status} ${response.statusText}`.trim(),
      url,
    };
  } catch {
    failed.value = true;
  } finally {
    sending.value = false;
  }
};
</script>

<template>
  <div class="border-default rounded-lg border p-4">
    <h3 class="mb-1 font-semibold">Try it</h3>

    <p class="text-muted mb-4 text-sm">
      Send a request and see the answer. These requests only read published
      collections, so they can't change anything.
    </p>

    <UAlert
      v-if="specError"
      color="error"
      variant="subtle"
      title="Couldn't load the API description. Reload the page to try again."
    />

    <form v-else class="flex flex-col gap-4" @submit.prevent="send">
      <UFormField label="Endpoint" :help="endpoint?.summary">
        <USelect
          v-model="selectedPath"
          :items="endpoints"
          :disabled="sending"
          :loading="!spec"
          class="w-full font-mono"
        />
      </UFormField>

      <div v-if="endpoint" class="grid gap-4 sm:grid-cols-2">
        <UFormField
          v-for="parameter in endpoint.parameters"
          :key="parameter.name"
          :label="parameter.name"
          :help="plainText(parameter.description)"
          :required="parameter.required"
        >
          <UInputTags
            v-if="parameter.schema.type === 'array'"
            v-model="listValues[parameter.name]"
            add-on-blur
            placeholder="Press Enter after each"
            class="w-full"
          />

          <USelect
            v-else-if="parameter.schema.enum"
            :model-value="textValue(parameter.name) || undefined"
            :items="parameter.schema.enum"
            :placeholder="String(parameter.schema.default ?? '')"
            class="w-full"
            @update:model-value="textValues[parameter.name] = $event"
          />

          <UInput
            v-else
            v-model="textValues[parameter.name]"
            :type="parameter.schema.type === 'integer' ? 'number' : 'text'"
            :min="parameter.schema.minimum"
            :max="parameter.schema.maximum"
            :placeholder="
              String(parameter.schema.default ?? parameter.schema.example ?? '')
            "
            class="w-full"
          />
        </UFormField>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <UButton
          type="submit"
          icon="i-lucide-play"
          :disabled="!canSend"
          :loading="sending"
        >
          Send
        </UButton>

        <code class="text-muted min-w-0 text-sm break-all">
          GET {{ requestUrl }}
        </code>
      </div>
    </form>

    <div aria-live="polite">
      <UAlert
        v-if="failed"
        color="error"
        variant="subtle"
        title="The request didn't go through. Check your connection and try again."
        class="mt-4"
      />

      <div v-if="result" class="mt-4">
        <div class="flex flex-wrap items-center gap-3">
          <UBadge :color="result.ok ? 'success' : 'error'" variant="subtle">
            {{ result.status }}
          </UBadge>

          <USwitch v-model="wrap" label="Wrap lines" class="ml-auto" />

          <UModal
            fullscreen
            :title="`GET ${result.url}`"
            description="The response to this request"
            :ui="{ body: 'flex flex-col', title: 'font-mono break-all' }"
          >
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-maximize-2"
            >
              Full screen
            </UButton>

            <template #actions>
              <!-- Leaves room for the close button in the corner -->
              <USwitch
                v-model="wrap"
                label="Wrap lines"
                class="me-10 ml-auto shrink-0"
              />
            </template>

            <template #body>
              <ApiResponseBody
                :parts="result.parts"
                :wrap="wrap"
                class="min-h-0 flex-1"
              />
            </template>
          </UModal>
        </div>

        <ApiResponseBody
          :parts="result.parts"
          :wrap="wrap"
          class="mt-2 max-h-96"
        />

        <p v-if="result.isCut" class="text-muted mt-2 text-sm">
          Only the start is shown.
          <ULink :to="result.url" external target="_blank" class="underline">
            Open the full response
          </ULink>
        </p>
      </div>
    </div>
  </div>
</template>
