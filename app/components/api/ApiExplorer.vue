<script setup lang="ts">
import { useClipboard } from "@vueuse/core";

interface Parameter {
  name: string;
  description: string;
  in: string;
  required?: boolean;
  schema: {
    default?: number | string;
    enum?: string[];
    example?: string;
    items?: { enum?: string[]; example?: string };
    maximum?: number;
    minimum?: number;
    type?: string;
  };
}

interface Operation {
  description?: string;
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

// Descriptions are Markdown, but only ever use it for code: every second part
const textParts = (markdown: string) =>
  markdown.split("`").map((text, index) => ({ isCode: index % 2 === 1, text }));

const typeHint = ({ items, maximum, minimum, type }: Parameter["schema"]) => {
  if (type === "array") {
    return items?.enum ? "One or more" : "Press Enter after each";
  }

  if (type !== "integer") return undefined;

  return `${minimum?.toLocaleString("en")} to ${maximum?.toLocaleString("en")}`;
};

const placeholder = ({ default: value, example, items }: Parameter["schema"]) =>
  String(value ?? example ?? items?.example ?? "");

// The full address, so it works when pasted elsewhere. Only known in the
// browser: behind a proxy, the server can get it wrong
const origin = ref("");
const fullUrl = computed(() => `${origin.value}${requestUrl.value}`);

onMounted(() => {
  origin.value = window.location.origin;
});

const { copied, copy } = useClipboard({ legacy: true });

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
  <div class="border-default rounded-xl border p-4 sm:p-6">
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

      <p v-if="endpoint?.description" class="text-muted text-sm">
        {{ endpoint.description }}
      </p>

      <div v-if="endpoint" class="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <UFormField
          v-for="parameter in endpoint.parameters"
          :key="parameter.name"
          :label="parameter.name"
          :hint="typeHint(parameter.schema)"
          :required="parameter.required"
        >
          <template #help>
            <template
              v-for="(part, index) in textParts(parameter.description)"
              :key="index"
            >
              <code v-if="part.isCode" class="text-highlighted text-xs">{{
                part.text
              }}</code>

              <template v-else>{{ part.text }}</template>
            </template>
          </template>

          <USelect
            v-if="parameter.schema.items?.enum"
            v-model="listValues[parameter.name]"
            :items="parameter.schema.items.enum"
            multiple
            placeholder="Any"
            class="w-full"
          />

          <UInputTags
            v-else-if="parameter.schema.type === 'array'"
            v-model="listValues[parameter.name]"
            add-on-blur
            :placeholder="placeholder(parameter.schema)"
            class="w-full"
          />

          <USelect
            v-else-if="parameter.schema.enum"
            :model-value="textValue(parameter.name) || undefined"
            :items="parameter.schema.enum"
            :placeholder="placeholder(parameter.schema)"
            class="w-full"
            @update:model-value="textValues[parameter.name] = $event"
          />

          <UInput
            v-else
            v-model="textValues[parameter.name]"
            :type="parameter.schema.type === 'integer' ? 'number' : 'text'"
            :min="parameter.schema.minimum"
            :max="parameter.schema.maximum"
            :placeholder="placeholder(parameter.schema)"
            class="w-full"
          />
        </UFormField>
      </div>

      <div
        class="border-default flex items-center gap-3 rounded-lg border py-1.5 pr-1.5 pl-3"
      >
        <UBadge
          label="GET"
          color="success"
          variant="subtle"
          class="font-mono"
        />

        <code class="text-highlighted min-w-0 flex-1 text-sm break-all">
          {{ fullUrl }}
        </code>

        <UButton
          :label="copied ? 'Copied' : 'Copy URL'"
          :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
          color="neutral"
          variant="ghost"
          size="sm"
          class="shrink-0"
          :disabled="!canSend"
          @click="copy(fullUrl)"
        />
      </div>

      <UButton
        type="submit"
        icon="i-lucide-play"
        class="self-start"
        :disabled="!canSend"
        :loading="sending"
      >
        Send
      </UButton>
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
