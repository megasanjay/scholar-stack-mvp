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

const onResponseError = () => {
  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your notifications",
    icon: "i-lucide-circle-alert",
  });
};

const [{ data: unreadPage }, { data: archivedPage }] = await Promise.all([
  useFetch("/api/notifications", {
    onResponseError,
    query: { read: "false" },
  }),
  useFetch("/api/notifications", {
    onResponseError,
    query: { read: "true" },
  }),
]);

const unread = ref<InboxNotification[]>(unreadPage.value?.notifications ?? []);
const archived = ref<InboxNotification[]>(
  archivedPage.value?.notifications ?? [],
);

const nextCursors = ref({
  archived: archivedPage.value?.nextCursor ?? null,
  unread: unreadPage.value?.nextCursor ?? null,
});

// Counts the ones that aren't loaded too
const unreadCount = ref(unreadPage.value?.unreadCount ?? 0);
const loadingMore = ref(false);

const visibleNotifications = computed(() =>
  selectedTab.value === "unread" ? unread.value : archived.value,
);

// Newest first. One moved here from the other tab can also arrive in a later
// page, so keep each only once
const mergeNotifications = (
  current: InboxNotification[],
  added: InboxNotification[],
) =>
  [...new Map([...current, ...added].map((n) => [n.id, n])).values()].sort(
    (a, b) => b.created.localeCompare(a.created),
  );

const loadMore = async () => {
  const tab = selectedTab.value;
  const cursor = nextCursors.value[tab];

  if (!cursor || loadingMore.value) return;

  loadingMore.value = true;

  try {
    const page = await $fetch("/api/notifications", {
      query: { cursor, read: tab === "archived" ? "true" : "false" },
    });

    const list = tab === "unread" ? unread : archived;

    list.value = mergeNotifications(list.value, page.notifications);
    nextCursors.value[tab] = page.nextCursor;
    unreadCount.value = page.unreadCount;
  } catch (error) {
    console.error(error);
    onResponseError();
  } finally {
    loadingMore.value = false;
  }
};

const removeFromLists = (id: string) => {
  unread.value = unread.value.filter((n) => n.id !== id);
  archived.value = archived.value.filter((n) => n.id !== id);
};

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

    const list = read ? archived : unread;

    removeFromLists(notification.id);
    list.value = mergeNotifications(list.value, [{ ...notification, read }]);

    if (notification.read !== read) unreadCount.value += read ? -1 : 1;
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
    removeFromLists(notification.id);

    if (!notification.read) unreadCount.value -= 1;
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
                v-if="unreadCount"
                :label="unreadCount"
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
            :has-more="!!nextCursors[selectedTab]"
            :loading-more="loadingMore"
            class="-mx-4 -my-4 sm:-mx-6 sm:-my-6"
            @load-more="loadMore"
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
