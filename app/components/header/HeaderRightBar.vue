<script setup lang="ts">
const route = useRoute();
const { loggedIn } = useUserSession();

const isCatalogPage = computed(() => route.path.startsWith("/view"));
const isInboxPage = computed(() => route.path.startsWith("/inbox"));

// Unread count for the inbox badge; refetched on navigation so it clears
// after notifications are read in the inbox
const { data: notifications, refresh: refreshNotifications } = useLazyFetch(
  "/api/notifications",
  {
    immediate: false,
    server: false,
  },
);

watch(
  [loggedIn, () => route.path],
  ([isLoggedIn]) => {
    if (isLoggedIn) refreshNotifications();
  },
  { immediate: true },
);

const unreadCount = computed(
  () => notifications.value?.unreadNotifications.length ?? 0,
);
</script>

<template>
  <div class="flex shrink-0 items-center gap-1 sm:gap-1.5">
    <AppSearch />

    <UButton
      label="Catalog"
      icon="i-lucide-library"
      to="/view"
      color="neutral"
      :variant="isCatalogPage ? 'soft' : 'ghost'"
      class="hidden sm:inline-flex"
    />

    <USeparator orientation="vertical" class="mx-1 hidden h-5 sm:block" />

    <UTooltip text="Inbox">
      <UChip
        :show="unreadCount > 0"
        :text="unreadCount > 9 ? '9+' : unreadCount"
        size="2xl"
        color="primary"
        inset
      >
        <UButton
          icon="i-lucide-bell"
          to="/inbox"
          color="neutral"
          :variant="isInboxPage ? 'soft' : 'ghost'"
          aria-label="Inbox"
        />
      </UChip>
    </UTooltip>

    <UColorModeButton />

    <AppProfileDropdown />
  </div>
</template>
