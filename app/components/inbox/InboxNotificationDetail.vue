<script setup lang="ts">
const props = defineProps<{
  busy?: boolean;
  notification: InboxNotification;
}>();

const emit = defineEmits<{
  close: [];
  delete: [];
  toggleRead: [];
}>();

// Notifications about things in the app link to an in-app path
const internalLink = computed(() =>
  /^\/(?!\/)/.test(props.notification.url) ? props.notification.url : undefined,
);

const link = computed(() =>
  internalLink.value ? undefined : safeHttpUrl(props.notification.url),
);
</script>

<template>
  <UDashboardPanel id="inbox-detail" class="min-h-0">
    <template #header>
      <UDashboardNavbar :title="notification.title || 'Notification'">
        <template #leading>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            class="-ms-1.5"
            aria-label="Close"
            @click="emit('close')"
          />
        </template>

        <template #right>
          <UTooltip
            :text="notification.read ? 'Mark as unread' : 'Mark as read'"
          >
            <UButton
              :icon="notification.read ? 'i-lucide-mail' : 'i-lucide-mail-open'"
              color="neutral"
              variant="ghost"
              :loading="busy"
              :aria-label="
                notification.read ? 'Mark as unread' : 'Mark as read'
              "
              @click="emit('toggleRead')"
            />
          </UTooltip>

          <UTooltip text="Delete">
            <UButton
              icon="i-lucide-trash"
              color="error"
              variant="ghost"
              :disabled="busy"
              aria-label="Delete"
              @click="emit('delete')"
            />
          </UTooltip>
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="flex items-start gap-3">
        <UIcon
          :name="notificationStyle(notification.type).icon"
          class="mt-0.5 size-5 shrink-0"
          :class="notificationStyle(notification.type).class"
        />

        <div class="min-w-0">
          <p class="text-highlighted font-semibold">
            {{ notification.title || "Untitled notification" }}
          </p>

          <time :datetime="notification.created" class="text-muted text-sm">
            {{ $dayjs(notification.created).format("MMMM D, YYYY - h:mm A") }}
          </time>
        </div>
      </div>

      <USeparator />

      <p class="whitespace-pre-line">{{ notification.body }}</p>

      <div v-if="internalLink">
        <UButton
          :to="internalLink"
          trailing-icon="i-lucide-arrow-right"
          color="neutral"
          variant="outline"
          label="Open"
        />
      </div>

      <div v-else-if="link">
        <UButton
          :to="link"
          target="_blank"
          trailing-icon="i-lucide-external-link"
          color="neutral"
          variant="outline"
          label="Open link"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
