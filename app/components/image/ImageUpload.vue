<script setup lang="ts">
const props = defineProps<{
  /** API route that takes the image with PUT and removes it with DELETE */
  url: string;
  title: string;
  description: string;
  imageUrl?: string;
  /** Generated image to show when there is no image at all */
  fallback: string;
  /** For a workspace or collection. People's images are round */
  square?: boolean;
  /** Called with the new URL, to update what the page shows */
  onChanged: (imageUrl: string) => unknown;
}>();

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

const toast = useToast();

const fileInput = useTemplateRef("fileInput");

const loading = ref<"remove" | "upload" | null>(null);

const uploaded = computed(() => isUploadedImage(props.imageUrl));

const showError = (title: string, description: string) =>
  toast.add({
    title,
    color: "error",
    description,
    icon: "i-lucide-circle-alert",
  });

const send = async (file?: File) => {
  loading.value = file ? "upload" : "remove";

  try {
    const { imageUrl } = await $fetch<{ imageUrl: string }>(props.url, {
      body: file,
      method: file ? "PUT" : "DELETE",
    });

    await props.onChanged(imageUrl);

    toast.add({
      title: file ? "Image updated" : "Image removed",
      color: "success",
      icon: "i-lucide-circle-check",
    });
  } catch (err) {
    console.error(err);

    showError(
      file ? "Image not uploaded" : "Image not removed",
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "Something went wrong. Please try again.",
    );
  } finally {
    loading.value = null;
  }
};

const pickFile = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  // So picking the same file again still counts as a change
  input.value = "";

  if (!file) return;

  if (!ACCEPT.includes(file.type)) {
    showError("Image not uploaded", "Choose a JPEG, PNG or WebP image");

    return;
  }

  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    showError(
      "Image not uploaded",
      `Images can be up to ${MAX_IMAGE_UPLOAD_BYTES / 1024 / 1024} MB`,
    );

    return;
  }

  await send(file);
};
</script>

<template>
  <section
    class="flex flex-col gap-5 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-6 sm:flex-row sm:items-center"
  >
    <UAvatar
      :src="imageUrl || fallback"
      :alt="title"
      class="size-20 shrink-0 text-2xl"
      :class="square ? 'rounded-[25%] bg-transparent' : ''"
    />

    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <h2 class="text-lg font-semibold">{{ title }}</h2>

      <p class="text-sm text-(--ui-text-muted)">{{ description }}</p>

      <p class="text-sm text-(--ui-text-dimmed)">
        JPEG, PNG or WebP, up to {{ MAX_IMAGE_UPLOAD_BYTES / 1024 / 1024 }} MB.
        Images that aren't square are cropped to the middle.
      </p>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <input
        ref="fileInput"
        type="file"
        class="hidden"
        :accept="ACCEPT.join(',')"
        :aria-label="title"
        @change="pickFile"
      />

      <UButton
        v-if="uploaded"
        color="neutral"
        variant="ghost"
        :loading="loading === 'remove'"
        :disabled="!!loading"
        @click="send()"
      >
        Remove
      </UButton>

      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-upload"
        :loading="loading === 'upload'"
        :disabled="!!loading"
        @click="fileInput?.click()"
      >
        {{ uploaded ? "Change" : "Upload image" }}
      </UButton>
    </div>
  </section>
</template>
