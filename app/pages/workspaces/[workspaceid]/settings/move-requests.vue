<script setup lang="ts">
definePageMeta({ skeleton: "list" });

const toast = useToast();
const route = useRoute();

const { workspaceid } = route.params as { workspaceid: string };

const busy = ref<{ action: "accept" | "decline"; id: string } | null>(null);

const { data: moveRequests, error } = await useFetch(
  `/api/workspaces/${workspaceid}/move-requests`,
);

if (error.value) {
  console.error(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description:
      "We couldn't load move requests. Only workspace owners and administrators can see them.",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo(`/workspaces/${workspaceid}/settings`);
}

const respond = async (requestId: string, action: "accept" | "decline") => {
  busy.value = { action, id: requestId };

  const moveRequest = moveRequests.value?.find(
    (request) => request.id === requestId,
  );

  try {
    await $fetch(`/api/workspaces/${workspaceid}/move-requests/${requestId}`, {
      body: { action },
      method: "POST",
    });

    toast.add(
      action === "accept"
        ? {
            title: "Collection moved",
            color: "success",
            description: "It now lives in this workspace.",
            icon: "i-lucide-circle-check",
            actions: [
              {
                label: "Open",
                color: "neutral",
                variant: "outline",
                to: `/collections/${moveRequest?.collection.id}`,
              },
            ],
          }
        : {
            title: "Move request declined",
            color: "success",
            description: "We've let the requester know.",
            icon: "i-lucide-circle-check",
          },
    );
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't respond to the move request",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    busy.value = null;

    // A failed request may have been closed or decided by someone else
    moveRequests.value = await $fetch(
      `/api/workspaces/${workspaceid}/move-requests`,
    ).catch(() => moveRequests.value);

    // Keeps the count badge in the settings nav and the collection list in step
    await refreshNuxtData(`workspace-${workspaceid}`);
  }
};
</script>

<template>
  <section
    class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
  >
    <div class="flex flex-col gap-1 px-6 pt-5 pb-4">
      <h2 class="text-lg font-semibold">Move requests</h2>

      <p class="text-sm text-(--ui-text-muted)">
        People asking to move a collection into this workspace. Accepting moves
        it here; anyone who isn't a member of this workspace loses access to it.
      </p>
    </div>

    <div
      v-if="!moveRequests?.length"
      class="mx-6 mb-6 flex flex-col items-center gap-2 rounded-xl border border-dashed border-(--ui-border) p-10 text-center"
    >
      <UIcon name="i-lucide-inbox" class="size-8 text-(--ui-text-dimmed)" />

      <span class="text-sm font-medium">No pending requests</span>

      <span class="text-sm text-(--ui-text-muted)">
        When someone asks to move a collection here, it will show up here.
      </span>
    </div>

    <ul
      v-else
      class="divide-y divide-(--ui-border) border-t border-(--ui-border)"
    >
      <li
        v-for="moveRequest in moveRequests"
        :key="moveRequest.id"
        class="flex flex-col gap-4 px-6 py-4 sm:flex-row sm:items-center"
      >
        <div class="flex min-w-0 flex-1 items-center gap-4">
          <UAvatar
            size="lg"
            class="shrink-0 rounded-[25%] bg-transparent"
            :src="
              withCacheBuster(
                moveRequest.collection.imageUrl,
                moveRequest.collection.updated,
              ) || entityAvatarUrl(moveRequest.collection.id)
            "
            :alt="moveRequest.collection.title"
          />

          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span
              class="truncate font-medium"
              :class="{
                'text-(--ui-text-muted) italic': !moveRequest.collection.title,
              }"
            >
              {{ moveRequest.collection.title || "Untitled collection" }}
            </span>

            <span class="text-sm text-(--ui-text-muted)">
              {{ moveRequest.requesterName }} wants to move it from
              <span class="font-medium">
                {{ moveRequest.fromWorkspace.title }}
              </span>
            </span>

            <span class="text-xs text-(--ui-text-dimmed)">
              Requested
              {{ $dayjs(moveRequest.created).format("MMM D, YYYY") }}
            </span>

            <span
              v-if="!moveRequest.requesterIsOwner"
              class="flex items-start gap-1 text-xs text-(--ui-warning)"
            >
              <UIcon
                name="i-lucide-triangle-alert"
                class="mt-0.5 size-3 shrink-0"
              />

              <span>
                {{ moveRequest.requesterName }} no longer owns
                {{ moveRequest.fromWorkspace.title }}, so this can't be
                accepted. Its new owner has to ask again.
              </span>
            </span>
          </div>
        </div>

        <div class="flex shrink-0 gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-x"
            :loading="busy?.id === moveRequest.id && busy?.action === 'decline'"
            :disabled="busy !== null"
            @click="respond(moveRequest.id, 'decline')"
          >
            Decline
          </UButton>

          <UButton
            color="primary"
            icon="i-lucide-check"
            :loading="busy?.id === moveRequest.id && busy?.action === 'accept'"
            :disabled="busy !== null || !moveRequest.requesterIsOwner"
            @click="respond(moveRequest.id, 'accept')"
          >
            Accept
          </UButton>
        </div>
      </li>
    </ul>
  </section>
</template>
