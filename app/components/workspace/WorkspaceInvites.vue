<script setup lang="ts">
const emit = defineEmits<{ accepted: [] }>();

const toast = useToast();
const { $dayjs } = useNuxtApp();

const { data: invites, refresh } = await useFetch("/api/user/invites");

// The workspace whose invitation is being answered
const answering = ref("");

const answer = async (
  invite: { id: string; title: string },
  action: "accept" | "decline",
) => {
  answering.value = invite.id;

  try {
    await $fetch(`/api/user/invites/${invite.id}`, {
      body: { action },
      method: "POST",
    });

    toast.add({
      title:
        action === "accept" ? "Invitation accepted" : "Invitation declined",
      color: "success",
      description:
        action === "accept"
          ? `You're now a member of ${invite.title}`
          : `You won't be added to ${invite.title}`,
      icon: "i-lucide-circle-check",
    });

    if (action === "accept") emit("accepted");
  } catch (error) {
    console.error(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't answer this invitation. It may be withdrawn.",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    await refresh();
    answering.value = "";
  }
};
</script>

<template>
  <section v-if="invites?.length" class="flex flex-col gap-4">
    <h2
      class="text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
    >
      Invitations
      <span class="ml-1 text-(--ui-text-dimmed)">({{ invites.length }})</span>
    </h2>

    <ul
      class="divide-y divide-(--ui-border) overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
    >
      <li
        v-for="invite in invites"
        :key="invite.id"
        class="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex min-w-0 items-center gap-3">
          <UAvatar
            alt=""
            size="xl"
            class="shrink-0 rounded-[25%] bg-transparent"
            :src="entityAvatarUrl(invite.id, invite.imageUrl)"
          />

          <div class="flex min-w-0 flex-col">
            <span class="truncate font-medium">{{ invite.title }}</span>

            <span class="text-sm text-(--ui-text-muted)">
              Invited {{ $dayjs(invite.created).fromNow() }}
            </span>
          </div>
        </div>

        <div class="flex shrink-0 gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :disabled="!!answering"
            @click="answer(invite, 'decline')"
          >
            Decline
          </UButton>

          <UButton
            :loading="answering === invite.id"
            :disabled="!!answering"
            @click="answer(invite, 'accept')"
          >
            Accept
          </UButton>
        </div>
      </li>
    </ul>
  </section>
</template>
