<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

definePageMeta({ skeleton: "team" });

const { user } = useUserSession();

const toast = useToast();

const { collectionid } = useRoute().params as { collectionid: string };

const {
  data: members,
  error,
  refresh: refreshMembers,
} = await useFetch<CollectionAccessTeam>(
  `/api/collections/${collectionid}/members`,
);

if (error.value) {
  console.error(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load the team for this collection",
    icon: "i-lucide-circle-alert",
  });
}

const {
  data: viewers,
  pending: viewersLoading,
  refresh: refreshViewers,
} = await useFetch(`/api/collections/${collectionid}/members/viewers`, {
  lazy: true,
  server: false,
});

const { collectionPermission, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const isAdmin = computed(() => collectionPermission.value === "admin");

/**
 * Roles
 */
const roleMeta: Record<
  string,
  {
    color: "primary" | "info" | "neutral";
    icon: string;
    label: string;
    order: number;
    publisher: boolean;
  }
> = {
  "collection-admin": {
    color: "info",
    icon: "i-lucide-shield-check",
    label: "Administrator",
    order: 2,
    publisher: true,
  },
  "collection-editor": {
    color: "neutral",
    icon: "i-lucide-pencil",
    label: "Editor",
    order: 3,
    publisher: false,
  },
  "workspace-admin": {
    color: "info",
    icon: "i-lucide-shield",
    label: "Workspace admin",
    order: 1,
    publisher: true,
  },
  "workspace-owner": {
    color: "primary",
    icon: "i-lucide-crown",
    label: "Workspace owner",
    order: 0,
    publisher: true,
  },
};

const isInherited = (role: string) => role.startsWith("workspace-");

const memberList = computed(() =>
  [...(members.value ?? [])]
    .filter((member) => !!member.id)
    .sort(
      (a, b) =>
        (roleMeta[a.role]?.order ?? 9) - (roleMeta[b.role]?.order ?? 9) ||
        (a.name || "").localeCompare(b.name || ""),
    ),
);

const publisherCount = computed(
  () =>
    memberList.value.filter((member) => roleMeta[member.role]?.publisher)
      .length,
);

const editorCount = computed(
  () => memberList.value.length - publisherCount.value,
);

/**
 * Filters
 */
const activeTab = ref("all");
const filterText = ref("");

const tabItems = computed(() => [
  {
    badge: memberList.value.length,
    label: "Everyone",
    value: "all",
  },
  {
    badge: publisherCount.value,
    icon: "i-lucide-send",
    label: "Can publish",
    value: "publishers",
  },
  {
    badge: editorCount.value,
    icon: "i-lucide-pencil",
    label: "Can edit",
    value: "editors",
  },
]);

const filteredMembers = computed(() => {
  const query = filterText.value.trim().toLowerCase();

  return memberList.value.filter((member) => {
    const isPublisher = !!roleMeta[member.role]?.publisher;

    if (activeTab.value === "publishers" && !isPublisher) return false;
    if (activeTab.value === "editors" && isPublisher) return false;

    if (!query) return true;

    return [member.name, member.emailAddress, roleMeta[member.role]?.label]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(query));
  });
});

/**
 * Member actions
 */
const permissionChangeLoading = ref("");

const changeMemberRole = async (
  memberId: string,
  request: {
    method: "PUT" | "DELETE";
    url: string;
  },
  messages: { success: string; title: string; failure: string },
  afterSuccess?: () => Promise<unknown> | unknown,
) => {
  permissionChangeLoading.value = memberId;

  try {
    await $fetch(request.url, {
      body: { userid: memberId },
      method: request.method,
    });

    toast.add({
      title: messages.title,
      color: "success",
      description: messages.success,
      icon: "i-lucide-circle-check",
    });

    await Promise.all([refreshMembers(), refreshViewers()]);
    await afterSuccess?.();
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        messages.failure,
      icon: "i-lucide-circle-alert",
    });
  } finally {
    permissionChangeLoading.value = "";
  }
};

const makeAdmin = (memberId: string) =>
  changeMemberRole(
    memberId,
    { method: "PUT", url: `/api/collections/${collectionid}/members/admin` },
    {
      failure: "We couldn't make this editor an administrator",
      success: "They can now publish this collection and manage its team.",
      title: "Administrator added",
    },
  );

const removeAdmin = (memberId: string) => {
  const isSelf = memberId === user.value?.id;

  return changeMemberRole(
    memberId,
    {
      method: "DELETE",
      url: `/api/collections/${collectionid}/members/publishers`,
    },
    {
      failure: "We couldn't remove the administrator role",
      success: isSelf
        ? "You are now an editor of this collection."
        : "They are now an editor of this collection.",
      title: "Administrator removed",
    },
    // Stepping down changes what this page lets you do
    isSelf
      ? () => refreshNuxtData(`collection-permission-${collectionid}`)
      : undefined,
  );
};

const removeEditor = (memberId: string) => {
  const isSelf = memberId === user.value?.id;

  return changeMemberRole(
    memberId,
    {
      method: "DELETE",
      url: `/api/collections/${collectionid}/members/editors`,
    },
    {
      failure: isSelf
        ? "We couldn't remove your editor access"
        : "We couldn't remove this editor",
      success: isSelf
        ? "You no longer have edit access to this collection."
        : "They can still view the collection as a workspace member.",
      title: isSelf ? "You left this collection" : "Editor removed",
    },
    isSelf ? () => navigateTo(`/collections/${collectionid}`) : undefined,
  );
};

const generateManageOptions = (
  member: CollectionAccessUser,
): DropdownMenuItem[][] => {
  const isSelf = member.id === user.value?.id;

  if (member.role === "collection-admin") {
    return [
      [
        {
          disabled: !isAdmin.value,
          icon: "i-lucide-shield-minus",
          label: isSelf ? "Step down to editor" : "Remove administrator",
          onSelect: () => removeAdmin(member.id),
        },
      ],
    ];
  }

  if (member.role === "collection-editor") {
    if (isSelf) {
      return [
        [
          {
            color: "error",
            icon: "i-lucide-log-out",
            label: "Leave collection",
            onSelect: () => removeEditor(member.id),
          },
        ],
      ];
    }

    return [
      [
        {
          disabled: !isAdmin.value,
          icon: "i-lucide-shield-plus",
          label: "Make administrator",
          onSelect: () => makeAdmin(member.id),
        },
      ],
      [
        {
          color: "error",
          disabled: !isAdmin.value,
          icon: "i-lucide-user-minus",
          label: "Remove editor",
          onSelect: () => removeEditor(member.id),
        },
      ],
    ];
  }

  return [];
};

const canManageMember = (member: CollectionAccessUser) =>
  !isInherited(member.role) && (isAdmin.value || member.id === user.value?.id);

/**
 * Add editor
 */
const userToInvite = ref<string | undefined>(undefined);
const inviteLoading = ref(false);

// A label replaces the button's text for screen readers, so it has the choice too
const inviteeLabel = computed(
  () =>
    viewerOptions.value.find(({ value }) => value === userToInvite.value)
      ?.label,
);

const viewerOptions = computed(() =>
  (viewers.value ?? []).map((viewer) => ({
    avatar: { alt: "", src: personAvatarUrl(viewer.value, viewer.imageUrl) },
    description: viewer.email_address,
    email: viewer.email_address,
    label: viewer.label?.trim() || viewer.email_address,
    value: viewer.value,
  })),
);

const addEditor = async () => {
  if (!userToInvite.value) return;

  inviteLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/members/editors`, {
      body: { userid: userToInvite.value },
      method: "POST",
    });

    toast.add({
      title: "Editor added",
      color: "success",
      description: "They can now edit this collection.",
      icon: "i-lucide-circle-check",
    });

    userToInvite.value = undefined;

    await Promise.all([refreshMembers(), refreshViewers()]);
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't add this editor",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    inviteLoading.value = false;
  }
};
</script>

<template>
  <div class="flex flex-col gap-8">
    <!-- Stats -->
    <div class="grid grid-cols-3 gap-4">
      <div
        class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
      >
        <span class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)">
          <UIcon name="i-lucide-send" class="size-3.5" />
          Can publish
        </span>

        <span class="text-2xl font-semibold">{{ publisherCount }}</span>
      </div>

      <div
        class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
      >
        <span class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)">
          <UIcon name="i-lucide-pencil" class="size-3.5" />
          Can edit
        </span>

        <span class="text-2xl font-semibold">{{ editorCount }}</span>
      </div>

      <div
        class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
      >
        <span class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)">
          <UIcon name="i-lucide-eye" class="size-3.5" />
          View only
        </span>

        <span class="text-2xl font-semibold">
          <USkeleton v-if="viewersLoading" class="mt-1 h-7 w-8" />

          <template v-else>{{ viewers?.length ?? 0 }}</template>
        </span>
      </div>
    </div>

    <!-- Add editor -->
    <section
      class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
    >
      <div class="flex flex-col gap-1 px-6 pt-5">
        <h2 class="text-lg font-semibold">Add an editor</h2>

        <p class="text-sm text-(--ui-text-muted)">
          Every workspace member can view this collection. Give someone edit
          access so they can change resources, relations and creators.
        </p>
      </div>

      <div class="flex flex-col gap-3 p-6 sm:flex-row sm:items-start">
        <USelectMenu
          v-model="userToInvite"
          :items="viewerOptions"
          value-key="value"
          :filter-fields="['label', 'email']"
          :loading="viewersLoading"
          :disabled="!isAdmin || inviteLoading"
          icon="i-lucide-user-search"
          placeholder="Search workspace members"
          :aria-label="`Search workspace members${inviteeLabel ? `: ${inviteeLabel}` : ''}`"
          :search-input="{ placeholder: 'Name or email...' }"
          size="lg"
          class="w-full flex-1"
        >
          <template #empty="{ searchTerm }">
            <span class="text-sm text-(--ui-text-muted)">
              <template v-if="searchTerm">
                No workspace members match “{{ searchTerm }}”.
              </template>

              <template v-else>
                No one left to add. Workspace owners and admins already manage
                every collection, and all other members are already editors or
                administrators here.
              </template>
            </span>
          </template>
        </USelectMenu>

        <UButton
          color="primary"
          icon="i-lucide-user-plus"
          size="lg"
          class="shrink-0 justify-center"
          :loading="inviteLoading || collectionPermissionGetLoading"
          :disabled="!isAdmin || !userToInvite"
          @click="addEditor"
        >
          Add editor
        </UButton>
      </div>

      <div
        class="flex items-center gap-1.5 border-t border-(--ui-border) bg-(--ui-bg-muted) px-6 py-3 text-sm text-(--ui-text-muted)"
      >
        <UIcon
          :name="isAdmin ? 'i-lucide-info' : 'i-lucide-lock'"
          class="size-4 shrink-0"
        />

        <template v-if="isAdmin">
          To add someone outside the workspace, invite them to the workspace
          first.
        </template>

        <template v-else>
          Only collection administrators can add editors.
        </template>
      </div>
    </section>

    <!-- Members -->
    <section class="flex flex-col gap-4">
      <div
        class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <UTabs
          v-model="activeTab"
          :items="tabItems"
          :content="false"
          size="sm"
          variant="pill"
          color="neutral"
          class="w-full sm:w-auto"
        />

        <UInput
          v-model="filterText"
          placeholder="Search people..."
          aria-label="Search people"
          icon="iconamoon:search-duotone"
          type="search"
          class="w-full sm:w-64"
        />
      </div>

      <ul
        v-if="filteredMembers.length"
        class="divide-y divide-(--ui-border) overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
      >
        <li
          v-for="member in filteredMembers"
          :key="member.id"
          class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-(--ui-bg-muted)/50"
        >
          <div class="flex min-w-0 items-center gap-3">
            <UAvatar
              alt=""
              size="lg"
              class="shrink-0"
              :src="personAvatarUrl(member.id, member.imageUrl)"
            />

            <div class="flex min-w-0 flex-col">
              <div class="flex items-center gap-2">
                <span class="truncate font-medium">
                  {{ member.name?.trim() || "Anonymous user" }}
                </span>

                <UBadge
                  v-if="user?.id === member.id"
                  color="neutral"
                  variant="outline"
                  size="sm"
                  class="shrink-0"
                >
                  You
                </UBadge>
              </div>

              <span class="truncate text-sm text-(--ui-text-muted)">
                {{ member.emailAddress }}
              </span>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-4">
            <span
              v-if="isInherited(member.role)"
              class="hidden text-xs text-(--ui-text-dimmed) md:inline"
            >
              Via workspace
            </span>

            <span
              v-else-if="member.created"
              class="hidden text-xs text-(--ui-text-dimmed) md:inline"
            >
              Added {{ $dayjs(member.created).format("MMM D, YYYY") }}
            </span>

            <UBadge
              :color="roleMeta[member.role]?.color ?? 'neutral'"
              :icon="roleMeta[member.role]?.icon"
              variant="subtle"
              class="w-36 justify-center"
            >
              {{ roleMeta[member.role]?.label ?? member.role }}
            </UBadge>

            <UTooltip
              v-if="isInherited(member.role)"
              text="Access comes from their workspace role. Change it on the workspace team page."
            >
              <UButton
                icon="i-lucide-ellipsis-vertical"
                color="neutral"
                variant="ghost"
                aria-label="Manage member"
                disabled
              />
            </UTooltip>

            <UDropdownMenu
              v-else
              :items="generateManageOptions(member)"
              :content="{ align: 'end', side: 'bottom', sideOffset: 8 }"
            >
              <UButton
                icon="i-lucide-ellipsis-vertical"
                color="neutral"
                variant="ghost"
                aria-label="Manage member"
                :disabled="!canManageMember(member)"
                :loading="
                  collectionPermissionGetLoading ||
                  permissionChangeLoading === member.id
                "
              />
            </UDropdownMenu>
          </div>
        </li>
      </ul>

      <UEmpty
        v-else
        :icon="filterText ? 'i-lucide-search-x' : 'i-lucide-users'"
        :title="filterText ? 'No people found' : 'Nobody here yet'"
        :description="
          filterText
            ? `Nobody matches “${filterText}”.`
            : activeTab === 'editors'
              ? 'Editors you add will show up here.'
              : 'People with access will show up here.'
        "
        variant="naked"
        class="rounded-xl border border-dashed border-(--ui-border) py-12"
      />
    </section>
  </div>
</template>
