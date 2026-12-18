<script setup lang="ts">
definePageMeta({ skeleton: "list" });

const toast = useToast();
const route = useRoute();

const { workspaceid } = route.params as { workspaceid: string };

const loadingId = ref<number | null>(null);

const { data: collections, error } = await useFetch(
  `/api/workspaces/${workspaceid}/hidden`,
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your hidden collections",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo(`/workspaces/${workspaceid}/settings`);
}

const unhideCollection = async (collectionId: number) => {
  loadingId.value = collectionId;

  try {
    await $fetch(`/api/collections/${collectionId}/unhide`, {
      method: "PUT",
    });

    collections.value = (collections.value ?? []).filter(
      (collection) => collection.id !== collectionId,
    );

    // Keeps the count badge in the settings nav in step
    await refreshNuxtData(`workspace-${workspaceid}`);

    toast.add({
      title: "Collection unhidden",
      color: "success",
      description: "It's back in your workspace list.",
      icon: "i-lucide-circle-check",
      actions: [
        {
          label: "Open",
          color: "neutral",
          variant: "outline",
          to: `/collections/${collectionId}`,
        },
      ],
    });
  } catch (error) {
    console.error(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't unhide the collection",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    loadingId.value = null;
  }
};
</script>

<template>
  <section
    class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
  >
    <div class="flex flex-col gap-1 px-6 pt-5 pb-4">
      <h2 class="text-lg font-semibold">Hidden collections</h2>

      <p class="text-sm text-(--ui-text-muted)">
        Collections you've hidden from this workspace. Hiding only affects you;
        other members still see them.
      </p>
    </div>

    <div
      v-if="!collections?.length"
      class="mx-6 mb-6 flex flex-col items-center gap-2 rounded-xl border border-dashed border-(--ui-border) p-10 text-center"
    >
      <UIcon name="i-lucide-eye" class="size-8 text-(--ui-text-dimmed)" />

      <span class="text-sm font-medium">Nothing hidden</span>

      <span class="text-sm text-(--ui-text-muted)">
        Collections you hide from their settings page will show up here.
      </span>
    </div>

    <ul
      v-else
      class="divide-y divide-(--ui-border) border-t border-(--ui-border)"
    >
      <li
        v-for="collection in collections"
        :key="collection.id"
        class="flex items-center gap-4 px-6 py-4"
      >
        <UAvatar
          size="lg"
          class="shrink-0 rounded-[25%] bg-transparent"
          :src="
            withCacheBuster(collection.imageUrl, collection.updated) ||
            entityAvatarUrl(collection.id)
          "
          :alt="collection.Version[0]?.collectionTitle"
        />

        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            class="truncate font-medium"
            :class="{
              'text-(--ui-text-muted) italic':
                !collection.Version[0]?.collectionTitle,
            }"
          >
            {{
              collection.Version[0]?.collectionTitle || "Untitled collection"
            }}
          </span>

          <span
            v-if="collection.Version[0]?.collectionDescription"
            class="line-clamp-1 text-sm text-(--ui-text-muted)"
          >
            {{ collection.Version[0]?.collectionDescription }}
          </span>

          <span class="text-xs text-(--ui-text-dimmed)">
            Updated {{ $dayjs(collection.updated).format("MMM D, YYYY") }}
          </span>
        </div>

        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-eye"
          class="shrink-0"
          :loading="loadingId === collection.id"
          :disabled="loadingId !== null && loadingId !== collection.id"
          @click="unhideCollection(collection.id)"
        >
          Unhide
        </UButton>
      </li>
    </ul>
  </section>
</template>
