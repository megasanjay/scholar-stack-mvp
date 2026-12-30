<script setup lang="ts">
const props = defineProps<{
  collectionid: string;
  published: boolean;
  /** Every address the collection has had. At most one is current */
  addresses: CollectionGETAPIResponse["addresses"];
}>();

const emit = defineEmits<{ changed: [] }>();

const toast = useToast();

const currentSlug = computed(
  () => props.addresses.find(({ current }) => current)?.slug ?? null,
);

const value = ref(currentSlug.value ?? "");
const loading = ref(false);
const serverError = ref<string>();

watch(currentSlug, (slug) => {
  value.value = slug ?? "";
});

watch(value, () => {
  serverError.value = undefined;
});

const normalized = computed(() => normalizeCollectionSlug(value.value));

const changed = computed(() => normalized.value !== (currentSlug.value ?? ""));

const former = computed(() =>
  props.addresses.filter(({ current }) => !current),
);

const allUsed = computed(() => props.addresses.length >= MAX_COLLECTION_SLUGS);

const error = computed(() => {
  if (serverError.value) return serverError.value;

  if (!normalized.value || !changed.value) return undefined;

  const slugError = collectionSlugError(normalized.value);

  if (slugError) return slugError;

  // Going back to a former address doesn't use up another one
  return allUsed.value &&
    !props.addresses.some(({ slug }) => slug === normalized.value)
    ? `All ${MAX_COLLECTION_SLUGS} addresses are used. Choose a former one instead`
    : undefined;
});

const usage = computed(() =>
  props.addresses.length
    ? `${props.addresses.length} of ${MAX_COLLECTION_SLUGS} used`
    : `Up to ${MAX_COLLECTION_SLUGS}, including former ones`,
);

const prefix = `${SITE_URL.replace(/^https?:\/\//, "")}/view/`;

const help = computed(() =>
  currentSlug.value && !normalized.value
    ? `${prefix}${currentSlug.value} will still work after you remove it`
    : `${prefix}${normalized.value || "my-collection"}`,
);

const save = async () => {
  loading.value = true;

  try {
    await $fetch(`/api/collections/${props.collectionid}/slug`, {
      body: { slug: normalized.value || null },
      method: "PUT",
    });

    toast.add({
      title: normalized.value ? "Address saved" : "Address removed",
      color: "success",
      icon: "i-lucide-circle-check",
    });

    emit("changed");
  } catch (err) {
    console.error(err);
    serverError.value =
      conflictMessage(err) ??
      ((err as { statusCode?: number }).statusCode === 429
        ? "Too many attempts. Try again in an hour"
        : "We couldn't save this address");
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <form
    class="flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-6"
    @submit.prevent="save"
  >
    <div class="flex flex-col gap-1">
      <h2 class="text-lg font-semibold">Custom address</h2>

      <p class="text-sm text-(--ui-text-muted)">
        A short link to the latest published version. It can change, so use the
        DOI or permanent link for citations.
        {{ published ? "" : "Publish this collection first to choose one." }}
      </p>
    </div>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-start">
      <UFormField
        label="Address"
        :error="error"
        :hint="usage"
        :help="help"
        class="flex-1"
      >
        <UInput
          v-model="value"
          :disabled="!published"
          :maxlength="COLLECTION_SLUG_MAX_LENGTH"
          placeholder="my-collection"
          autocapitalize="none"
          autocomplete="off"
          spellcheck="false"
          icon="i-lucide-link"
          class="w-full font-mono"
          size="lg"
        />
      </UFormField>

      <UButton
        type="submit"
        size="lg"
        class="sm:mt-6"
        :loading="loading"
        :disabled="!published || !changed || !!error"
      >
        {{ currentSlug && !normalized ? "Remove" : "Save" }}
      </UButton>
    </div>

    <div
      v-if="former.length"
      class="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-(--ui-border) pt-4 text-sm text-(--ui-text-muted)"
    >
      <span>Former addresses still work and count as used:</span>

      <UButton
        v-for="{ slug: address } in former"
        :key="address"
        type="button"
        color="primary"
        variant="link"
        size="sm"
        class="p-0 font-mono break-all"
        :label="address"
        :aria-label="`Use ${address} again`"
        :disabled="!published || loading"
        @click="value = address"
      />
    </div>
  </form>
</template>
