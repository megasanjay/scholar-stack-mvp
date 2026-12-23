<script setup lang="ts">
const props = defineProps<{
  notifications: InboxNotification[];
  hasMore?: boolean;
  loadingMore?: boolean;
}>();

const emit = defineEmits<{ loadMore: [] }>();

const selectedId = defineModel<string | null>({ default: null });

const itemRefs = ref<Record<string, Element | null>>({});

watch(selectedId, (id) => {
  if (!id) return;

  itemRefs.value[id]?.scrollIntoView({ block: "nearest" });
});

// Arrow keys move through the list, like a mail client
const move = (step: number) => {
  if (props.notifications.length === 0) return;

  const index = props.notifications.findIndex((n) => n.id === selectedId.value);
  const next = Math.min(
    Math.max(index === -1 ? 0 : index + step, 0),
    props.notifications.length - 1,
  );

  selectedId.value = props.notifications[next]?.id ?? null;
};

defineShortcuts({
  arrowdown: () => move(1),
  arrowup: () => move(-1),
});
</script>

<template>
  <div
    v-if="notifications.length === 0 && !hasMore"
    class="text-muted flex flex-1 flex-col items-center justify-center gap-2 p-6 text-sm"
  >
    <UIcon name="i-lucide-inbox" class="size-8" />

    <span>Nothing here</span>
  </div>

  <div v-else class="divide-default divide-y overflow-y-auto">
    <button
      v-for="notification in notifications"
      :key="notification.id"
      :ref="(el) => (itemRefs[notification.id] = el as Element | null)"
      type="button"
      class="w-full cursor-pointer border-l-2 p-4 text-left text-sm transition-colors sm:px-6"
      :class="
        selectedId === notification.id
          ? 'border-primary bg-primary/10'
          : 'hover:border-primary hover:bg-primary/5 border-transparent'
      "
      :aria-current="selectedId === notification.id ? 'true' : undefined"
      @click="selectedId = notification.id"
    >
      <div
        class="flex items-center justify-between gap-2"
        :class="notification.read ? 'text-toned' : 'text-highlighted'"
      >
        <div class="flex min-w-0 items-center gap-2">
          <UIcon
            :name="notificationStyle(notification.type).icon"
            class="size-4 shrink-0"
            :class="notificationStyle(notification.type).class"
          />

          <span
            class="truncate"
            :class="{ 'font-semibold': !notification.read }"
          >
            {{ notification.title || "Untitled notification" }}
          </span>

          <template v-if="!notification.read"
            ><UChip standalone size="sm" />

            <span class="sr-only">Unread</span></template
          >
        </div>

        <time
          :datetime="notification.created"
          class="text-muted shrink-0 text-xs"
        >
          {{ $dayjs(notification.created).fromNow() }}
        </time>
      </div>

      <p class="text-dimmed mt-1 line-clamp-1">
        {{ notification.body }}
      </p>
    </button>

    <div v-if="hasMore" class="flex justify-center p-4">
      <UButton
        color="neutral"
        variant="outline"
        :loading="loadingMore"
        @click="emit('loadMore')"
      >
        Load more
      </UButton>
    </div>
  </div>
</template>
