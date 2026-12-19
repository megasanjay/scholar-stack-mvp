<script setup lang="ts">
const props = defineProps<{
  /** API route that returns an ActivityPage */
  url: string;
}>();

const toast = useToast();

const { data, error } = await useFetch<ActivityPage>(props.url);

if (error.value) {
  console.error(error.value);
}

const entries = ref(data.value?.entries ?? []);
const nextCursor = ref(data.value?.nextCursor ?? null);
const loadingMore = ref(false);

const loadMore = async () => {
  if (!nextCursor.value) return;

  loadingMore.value = true;

  try {
    const page = await $fetch<ActivityPage>(props.url, {
      query: { cursor: nextCursor.value },
    });

    entries.value.push(...page.entries);
    nextCursor.value = page.nextCursor;
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load more activity",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    loadingMore.value = false;
  }
};

const userName = (entry: (typeof entries.value)[number]) =>
  entry.user?.name ?? DELETED_USER_NAME;
</script>

<template>
  <UAlert
    v-if="error"
    color="error"
    variant="subtle"
    icon="i-lucide-circle-alert"
    title="We couldn't load the activity"
    description="Reload the page to try again."
  />

  <UEmpty
    v-else-if="!entries.length"
    icon="i-lucide-activity"
    title="No activity yet"
    description="Changes made from now on will show up here."
    variant="naked"
    class="rounded-xl border border-dashed border-(--ui-border) py-12"
  />

  <div v-else class="flex flex-col gap-4">
    <ul
      class="divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-bg)"
    >
      <li
        v-for="entry in entries"
        :key="entry.id"
        class="flex items-start gap-3 px-4 py-3 sm:px-6"
      >
        <UAvatar
          v-if="entry.agentName"
          icon="i-lucide-bot"
          size="sm"
          class="mt-0.5 shrink-0"
        />

        <UAvatar
          v-else-if="entry.user"
          :src="personAvatarUrl(entry.user.id, entry.user.imageUrl)"
          :alt="userName(entry)"
          size="sm"
          class="mt-0.5 shrink-0"
        />

        <UAvatar
          v-else
          icon="i-lucide-user"
          size="sm"
          class="mt-0.5 shrink-0"
        />

        <div class="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
          <span>
            <template v-if="entry.agentName">
              <span class="font-medium">{{ entry.agentName }}</span>

              <span class="text-(--ui-text-muted)">
                (agent of {{ userName(entry) }})
              </span>
            </template>

            <span v-else class="font-medium">{{ userName(entry) }}</span>
            {{ activityLabel(entry.action, entry.subjectName) }}
          </span>

          <span
            v-if="entry.summary"
            class="line-clamp-3 break-words text-(--ui-text-muted)"
          >
            {{ entry.summary }}
          </span>

          <UTooltip :text="displayLongDate(entry.created)">
            <time
              :datetime="entry.created"
              class="w-max text-xs text-(--ui-text-dimmed)"
            >
              {{ displayDateDifference(entry.created) }} ago
            </time>
          </UTooltip>
        </div>
      </li>
    </ul>

    <UButton
      v-if="nextCursor"
      color="neutral"
      variant="outline"
      class="self-center"
      :loading="loadingMore"
      @click="loadMore"
    >
      Load more
    </UButton>
  </div>
</template>
