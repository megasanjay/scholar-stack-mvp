<script setup lang="ts">
import { breakpointsTailwind, useBreakpoints } from "@vueuse/core";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "inbox",
});

useSeoMeta({
  title: "Inbox",
});

const toast = useToast();

const tabs = [
  { label: "Unread", value: "unread" },
  { label: "Archived", value: "archived" },
];

const selectedTab = ref<"unread" | "archived">("unread");
const selectedId = ref<string | null>(null);
const busy = ref(false);

const { data: notifications, refresh } = await useFetch("/api/notifications", {
  onResponseError: () => {
    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't load your notifications",
      icon: "i-lucide-circle-alert",
    });
  },
});

const unread = computed<InboxNotification[]>(
  () => notifications.value?.unreadNotifications ?? [],
);

const archived = computed<InboxNotification[]>(
  () => notifications.value?.allNotifications ?? [],
);

const visibleNotifications = computed(() =>
  selectedTab.value === "unread" ? unread.value : archived.value,
);

// Look in both lists: marking one as read moves it to the other tab, and the
// open notification should stay open when that happens
const selectedNotification = computed(
  () =>
    [...unread.value, ...archived.value].find(
      (n) => n.id === selectedId.value,
    ) ?? null,
);

const isPanelOpen = computed({
  get: () => !!selectedNotification.value,
  set: (value: boolean) => {
    if (!value) selectedId.value = null;
  },
});

const breakpoints = useBreakpoints(breakpointsTailwind);
const isMobile = breakpoints.smaller("lg");

const showError = (error: { data?: { statusMessage?: string } }) => {
  toast.add({
    title: "Something went wrong",
    color: "error",
    description: error.data?.statusMessage,
    icon: "i-lucide-circle-alert",
  });
};

const setRead = async (notification: InboxNotification, read: boolean) => {
  busy.value = true;

  try {
    await $fetch(`/api/notifications/${notification.id}`, {
      body: { action: read ? "mark-as-read" : "mark-as-unread" },
      method: "POST",
    });

    await refresh();
  } catch (error) {
    showError(error as { data?: { statusMessage?: string } });
  } finally {
    busy.value = false;
  }
};

const deleteNotification = async (notification: InboxNotification) => {
  busy.value = true;

  try {
    await $fetch(`/api/notifications/${notification.id}`, {
      method: "DELETE",
    });

    selectedId.value = null;

    await refresh();
  } catch (error) {
    showError(error as { data?: { statusMessage?: string } });
  } finally {
    busy.value = false;
  }
};

// Opening an unread notification marks it as read, like a mail client
watch(selectedNotification, (notification, previous) => {
  if (notification && !notification.read && notification.id !== previous?.id) {
    setRead(notification, true);
  }
});

// Clear the selection when switching tabs so the detail doesn't point at a
// notification that isn't in the visible list
watch(selectedTab, () => {
  selectedId.value = null;
});
</script>

<template>
  <UContainer class="px-0 sm:px-0 lg:px-8">
    <!--
      Same width as the header contents so the panels line up with the logo
      and nav (edge to edge on small screens). Fills the space under the app
      header instead of the whole viewport.
    -->
    <UDashboardGroup
      storage-key="inbox"
      class="border-default relative inset-auto h-[calc(100dvh-var(--ui-header-height)-1px)] lg:border-x"
    >
      <UDashboardPanel
        id="inbox-list"
        :default-size="30"
        :min-size="22"
        :max-size="45"
        resizable
        class="min-h-0"
      >
        <template #header>
          <UDashboardNavbar title="Inbox">
            <template #trailing>
              <UBadge
                v-if="unread.length"
                :label="unread.length"
                variant="subtle"
              />
            </template>

            <template #right>
              <UTabs
                v-model="selectedTab"
                :items="tabs"
                :content="false"
                size="xs"
              />
            </template>
          </UDashboardNavbar>
        </template>

        <template #body>
          <InboxList
            v-model="selectedId"
            :notifications="visibleNotifications"
            class="-mx-4 -my-4 sm:-mx-6 sm:-my-6"
          />
        </template>
      </UDashboardPanel>

      <template v-if="!isMobile">
        <InboxNotificationDetail
          v-if="selectedNotification"
          :notification="selectedNotification"
          :busy="busy"
          @close="selectedId = null"
          @toggle-read="
            setRead(selectedNotification, !selectedNotification.read)
          "
          @delete="deleteNotification(selectedNotification)"
        />

        <div
          v-else
          class="text-dimmed hidden flex-1 flex-col items-center justify-center gap-2 lg:flex"
        >
          <UIcon name="i-lucide-inbox" class="size-24" />

          <span>Select a notification to read it</span>
        </div>
      </template>

      <ClientOnly>
        <USlideover
          v-if="isMobile"
          v-model:open="isPanelOpen"
          title="Notification"
          description="The notification you selected"
        >
          <template #content>
            <InboxNotificationDetail
              v-if="selectedNotification"
              :notification="selectedNotification"
              :busy="busy"
              @close="selectedId = null"
              @toggle-read="
                setRead(selectedNotification, !selectedNotification.read)
              "
              @delete="deleteNotification(selectedNotification)"
            />
          </template>
        </USlideover>
      </ClientOnly>
    </UDashboardGroup>
  </UContainer>
</template>
