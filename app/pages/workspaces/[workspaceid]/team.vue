<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "team",
});

const { user } = useUserSession();

const toast = useToast();
const route = useRoute();

const { workspaceid } = route.params as { workspaceid: string };

const { data: workspace } = await useFetch(`/api/workspaces/${workspaceid}`, {
  key: `workspace-${workspaceid}`,
});

useSeoMeta({
  title: () =>
    workspace.value?.title ? `Team · ${workspace.value.title}` : "Team",
});

const personalWorkspace = computed(() => workspace.value?.type === "personal");

const schema = z.object({
  user: z
    .string()
    .trim()
    .refine((value) => !value || z.email().safeParse(value).success, {
      message: "Enter a valid email address",
    }),
});

type Schema = z.output<typeof schema>;

const state = reactive({
  user: "",
});

const permissionChangeLoading = ref("");
const inviteLoading = ref(false);

const selectedMember = ref<string | null>(null);

const transferTarget = ref<{ id: string; name: string } | null>(null);
const transferLoading = ref(false);

const activeTab = ref("members");
const filterText = ref("");

const {
  data: members,
  error,
  refresh: refreshMembers,
} = await useFetch(`/api/workspaces/${workspaceid}/members`, {});

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your workspace details",
    icon: "i-lucide-circle-alert",
  });
}

const { workspacePermission, workspacePermissionGetLoading } =
  await useWorkspacePermission(workspaceid);

const canManage = computed(
  () =>
    workspacePermission.value === "owner" ||
    workspacePermission.value === "admin",
);

// Only the owner can change roles or hand the workspace over
const isOwner = computed(() => workspacePermission.value === "owner");

const canInvite = computed(() => !personalWorkspace.value && canManage.value);

const roleOrder: Record<string, number> = { admin: 1, member: 2, owner: 0 };

const memberList = computed(() =>
  [...(members.value?.members ?? [])].sort(
    (a, b) =>
      (roleOrder[a.role] ?? 3) - (roleOrder[b.role] ?? 3) ||
      (a.name || "").localeCompare(b.name || ""),
  ),
);

const invitationList = computed(() => members.value?.invitedMembers ?? []);

const adminCount = computed(
  () =>
    memberList.value.filter((m) => m.role === "admin" || m.role === "owner")
      .length,
);

const matchesFilter = (...values: (string | null | undefined)[]) => {
  const query = filterText.value.trim().toLowerCase();

  if (!query) {
    return true;
  }

  return values.some((value) => value?.toLowerCase().includes(query));
};

const filteredMembers = computed(() =>
  memberList.value.filter((member) =>
    matchesFilter(member.name, member.emailAddress, member.role),
  ),
);

const filteredInvitations = computed(() =>
  invitationList.value.filter((invite) => matchesFilter(invite.id)),
);

const tabItems = computed(() => [
  {
    badge: memberList.value.length,
    icon: "i-lucide-users",
    label: "Members",
    value: "members",
  },
  // Only owners and admins can see who was invited
  ...(canManage.value
    ? [
        {
          badge: invitationList.value.length,
          disabled: personalWorkspace.value,
          icon: "i-lucide-mail",
          label: "Pending invitations",
          value: "invitations",
        },
      ]
    : []),
]);

const roleMeta: Record<
  string,
  { color: "primary" | "info" | "neutral"; icon: string; label: string }
> = {
  admin: { color: "info", icon: "i-lucide-shield", label: "Admin" },
  member: { color: "neutral", icon: "i-lucide-user", label: "Member" },
  owner: { color: "primary", icon: "i-lucide-crown", label: "Owner" },
};

const generateManageOptions = (memberId: string) => {
  // me
  const currentMember = members.value?.members.find(
    (member) => member.id === user.value?.id,
  );

  // target member
  const targetMember = members.value?.members.find(
    (member) => member.id === memberId,
  );

  if (!targetMember || !currentMember) {
    return [];
  }

  const roleOptions = [
    ...(isOwner.value &&
    !personalWorkspace.value &&
    targetMember.role === "admin"
      ? [
          {
            icon: "i-lucide-crown",
            key: "transferOwnership",
            label: "Transfer ownership",
            onSelect: () => {
              transferTarget.value = {
                id: targetMember.id,
                name: targetMember.name?.trim() || "Anonymous user",
              };
            },
          },
        ]
      : []),
    ...(isOwner.value && targetMember.role === "member"
      ? [
          {
            disabled:
              members.value?.members.length === 1 ||
              user.value?.id === memberId,
            icon: "i-lucide-shield-plus",
            key: "makeWorkspaceAdmin",
            label: "Make administrator",
            onSelect: () => {
              manageMember("makeWorkspaceAdmin");
            },
          },
        ]
      : []),
    ...(isOwner.value &&
    targetMember.role === "admin" &&
    targetMember.id !== currentMember.id
      ? [
          {
            icon: "i-lucide-shield-minus",
            key: "removeAdministrator",
            label: "Remove administrator",
            onSelect: () => {
              manageMember("removeAdministrator");
            },
          },
        ]
      : []),
  ];

  const destructiveOptions = [
    ...(targetMember.id === currentMember.id
      ? [
          {
            color: "error" as const,
            disabled: currentMember.role === "owner",
            icon: "i-lucide-log-out",
            key: "leaveWorkspace",
            label: "Leave workspace",
            onSelect: () => {
              manageMember("leaveWorkspace");
            },
          },
        ]
      : []),
    ...(targetMember.id !== currentMember.id
      ? [
          {
            color: "error" as const,
            description:
              targetMember.role === "owner"
                ? "The owner can't be removed"
                : targetMember.role === "admin"
                  ? "Remove admin role first"
                  : undefined,
            disabled: targetMember.role !== "member",
            icon: "i-lucide-user-minus",
            key: "removeMember",
            label: "Remove from workspace",
            onSelect: () => {
              manageMember("removeMember");
            },
          },
        ]
      : []),
  ];

  return [roleOptions, destructiveOptions].filter((group) => group.length > 0);
};

const manageMember = async (key: string) => {
  if (!selectedMember.value) {
    return;
  }

  if (key === "removeMember" || key === "leaveWorkspace") {
    const body = {
      userid: selectedMember.value,
    };

    permissionChangeLoading.value = selectedMember.value;

    await $fetch(`/api/workspaces/${workspaceid}/members`, {
      body: JSON.stringify(body),

      method: "DELETE",
    })
      .then(async () => {
        if (key === "leaveWorkspace") {
          toast.add({
            title: "Left workspace",
            color: "success",
            description: "You've left this workspace",
            icon: "i-lucide-circle-check",
          });

          await navigateTo("/workspaces");
        } else if (key === "removeMember") {
          toast.add({
            title: "Member removed",
            color: "success",
            description: "We've removed this member from your workspace",
            icon: "i-lucide-circle-check",
          });

          await refreshMembers();
        }
      })
      .catch((err) => {
        console.log(err);
        toast.add({
          title: "Something went wrong",
          color: "error",
          description: "We couldn't remove this member from your workspace",
          icon: "i-lucide-circle-alert",
        });
      })
      .finally(() => {
        permissionChangeLoading.value = "";
      });
  }
  if (key === "makeWorkspaceAdmin") {
    const body = {
      userid: selectedMember.value,
    };

    permissionChangeLoading.value = selectedMember.value;

    await $fetch(`/api/workspaces/${workspaceid}/members/admin`, {
      body: JSON.stringify(body),

      method: "POST",
    })
      .then(async () => {
        toast.add({
          title: "Member promoted",
          color: "success",
          description: "We've promoted this member to an administrator",
          icon: "i-lucide-circle-check",
        });

        await refreshMembers();
      })
      .catch((err) => {
        console.log(err);

        toast.add({
          title: "Something went wrong",
          color: "error",
          description: "We couldn't promote this member to an administrator",
          icon: "i-lucide-circle-alert",
        });
      })
      .finally(() => {
        permissionChangeLoading.value = "";
      });
  } else if (key === "removeAdministrator") {
    const body = {
      userid: selectedMember.value,
    };

    permissionChangeLoading.value = selectedMember.value;

    await $fetch(`/api/workspaces/${workspaceid}/members/admin`, {
      body: JSON.stringify(body),

      method: "DELETE",
    })
      .then(async () => {
        toast.add({
          title: "Administrator role removed",
          color: "success",
          description: "We've removed the administrator role from this member",
          icon: "i-lucide-circle-check",
        });

        await refreshMembers();
      })
      .catch((err) => {
        console.log(err);

        toast.add({
          title: "Something went wrong",
          color: "error",
          description:
            "We couldn't remove the administrator role from this member",
          icon: "i-lucide-circle-alert",
        });
      })
      .finally(() => {
        permissionChangeLoading.value = "";
      });
  }
};

const transferOwnership = async () => {
  if (!transferTarget.value) {
    return;
  }

  const { id, name } = transferTarget.value;

  transferLoading.value = true;

  await $fetch(`/api/workspaces/${workspaceid}/members/owner`, {
    body: { userid: id },
    method: "POST",
  })
    .then(async () => {
      toast.add({
        title: "Ownership transferred",
        color: "success",
        description: `${name} now owns this workspace. You are an admin.`,
        icon: "i-lucide-circle-check",
      });

      transferTarget.value = null;

      // Your own role changed too
      await Promise.all([
        refreshMembers(),
        refreshNuxtData(`workspace-permission-${workspaceid}`),
      ]);
    })
    .catch((err) => {
      console.log(err);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description:
          err.data?.statusMessage || "We couldn't transfer this workspace",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      transferLoading.value = false;
    });
};

const cancelInvitation = async (memberId: string) => {
  permissionChangeLoading.value = memberId;

  await $fetch(`/api/workspaces/${workspaceid}/members/invitation`, {
    body: JSON.stringify({ emailAddress: memberId }),

    method: "DELETE",
  })
    .then(async () => {
      toast.add({
        title: "Invitation cancelled",
        color: "success",
        description: "We've cancelled the invitation for this user",
        icon: "i-lucide-circle-check",
      });

      await refreshMembers();
    })
    .catch((err) => {
      console.log(err);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't cancel the invitation for this user",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      permissionChangeLoading.value = "";
    });
};

async function onSubmit(event: FormSubmitEvent<Schema>) {
  if (!event.data.user) return;

  const body = {
    user: event.data.user,
  };

  inviteLoading.value = true;

  await $fetch(`/api/workspaces/${workspaceid}/members`, {
    body: JSON.stringify(body),

    method: "POST",
  })
    .then(async () => {
      toast.add({
        title: "Invitation sent",
        color: "success",
        description:
          "We've sent an invitation for this user to join your workspace",
        icon: "i-lucide-circle-check",
      });

      state.user = "";

      await refreshMembers();
    })
    .catch((err) => {
      console.log(err);

      toast.add({
        title: "Something went wrong",
        color: "error",
        description: "We couldn't invite this user to your workspace",
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      inviteLoading.value = false;
    });
}
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Team"
        description="Invite people and manage who can collaborate in this workspace."
        :ui="{ root: 'border-b-0' }"
      />

      <UPageBody>
        <div class="flex flex-col gap-8">
          <!-- Stats -->
          <div
            class="grid gap-4"
            :class="canManage ? 'grid-cols-3' : 'grid-cols-2'"
          >
            <div
              class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
            >
              <span
                class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)"
              >
                <UIcon name="i-lucide-users" class="size-3.5" />
                Members
              </span>

              <span class="text-2xl font-semibold">
                {{ memberList.length }}
              </span>
            </div>

            <div
              class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
            >
              <span
                class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)"
              >
                <UIcon name="i-lucide-shield" class="size-3.5" />
                Owners &amp; admins
              </span>

              <span class="text-2xl font-semibold">{{ adminCount }}</span>
            </div>

            <div
              v-if="canManage"
              class="flex flex-col gap-1 rounded-xl border border-(--ui-border) p-4"
            >
              <span
                class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)"
              >
                <UIcon name="i-lucide-mail" class="size-3.5" />
                Pending invites
              </span>

              <span class="text-2xl font-semibold">
                {{ invitationList.length }}
              </span>
            </div>
          </div>

          <!-- Invite -->
          <UAlert
            v-if="personalWorkspace"
            color="warning"
            variant="subtle"
            icon="i-lucide-lock"
            title="This is your personal workspace"
            description="Personal workspaces are private to you. Create an organization workspace to collaborate with others."
          />

          <UForm
            v-else
            :schema="schema"
            :state="state"
            :disabled="!canInvite"
            class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
            @submit="onSubmit"
          >
            <div class="flex flex-col gap-1 px-6 pt-5">
              <h2 class="text-lg font-semibold">Invite a teammate</h2>

              <p class="text-sm text-(--ui-text-muted)">
                People who already have a {{ APP_NAME }} account are added right
                away. Everyone else joins when they sign up with that email
                address. We don't email them yet, so let them know yourself.
              </p>
            </div>

            <div class="flex flex-col gap-3 p-6 sm:flex-row sm:items-start">
              <UFormField name="user" class="flex-1">
                <UInput
                  v-model="state.user"
                  type="email"
                  icon="i-lucide-at-sign"
                  placeholder="colleague@university.edu"
                  autocomplete="off"
                  size="lg"
                  class="w-full"
                  :disabled="!canInvite || inviteLoading"
                />
              </UFormField>

              <UButton
                type="submit"
                color="primary"
                icon="i-lucide-send"
                size="lg"
                class="shrink-0 justify-center"
                :loading="inviteLoading || workspacePermissionGetLoading"
                :disabled="!canInvite || !state.user.trim()"
              >
                Send invite
              </UButton>
            </div>

            <div
              v-if="!workspacePermissionGetLoading && !canManage"
              class="flex items-center gap-1.5 border-t border-(--ui-border) bg-(--ui-bg-muted) px-6 py-3 text-sm text-(--ui-text-muted)"
            >
              <UIcon name="i-lucide-lock" class="size-4" />
              Only owners and administrators can invite new members.
            </div>
          </UForm>

          <!-- Members / invitations -->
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
                :aria-label="
                  activeTab === 'members'
                    ? 'Search members'
                    : 'Search invitations'
                "
                :placeholder="
                  activeTab === 'members'
                    ? 'Search members...'
                    : 'Search invitations...'
                "
                icon="iconamoon:search-duotone"
                type="search"
                class="w-full sm:w-64"
              />
            </div>

            <!-- Members -->
            <template v-if="activeTab === 'members'">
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
                      class="hidden text-xs text-(--ui-text-dimmed) md:inline"
                    >
                      Joined {{ $dayjs(member.created).format("MMM D, YYYY") }}
                    </span>

                    <UBadge
                      :color="roleMeta[member.role]?.color ?? 'neutral'"
                      :icon="roleMeta[member.role]?.icon"
                      variant="subtle"
                      class="w-24 justify-center"
                    >
                      {{ roleMeta[member.role]?.label ?? member.role }}
                    </UBadge>

                    <UDropdownMenu
                      :items="generateManageOptions(member.id)"
                      :content="{
                        align: 'end',
                        side: 'bottom',
                        sideOffset: 8,
                      }"
                    >
                      <UButton
                        icon="i-lucide-ellipsis-vertical"
                        color="neutral"
                        variant="ghost"
                        aria-label="Manage member"
                        :disabled="
                          personalWorkspace ||
                          (member.id !== user?.id && !canManage)
                        "
                        :loading="
                          workspacePermissionGetLoading ||
                          permissionChangeLoading === member.id
                        "
                        @click="selectedMember = member.id"
                      />
                    </UDropdownMenu>
                  </div>
                </li>
              </ul>

              <UEmpty
                v-else
                icon="i-lucide-search-x"
                title="No members found"
                :description="`Nobody matches “${filterText}”.`"
                variant="naked"
                class="rounded-xl border border-dashed border-(--ui-border) py-12"
              />
            </template>

            <!-- Invitations -->
            <template v-else>
              <ul
                v-if="filteredInvitations.length"
                class="divide-y divide-(--ui-border) overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
              >
                <li
                  v-for="invite in filteredInvitations"
                  :key="invite.id"
                  class="flex items-center justify-between gap-4 px-5 py-4"
                >
                  <div class="flex min-w-0 items-center gap-3">
                    <div
                      class="flex size-10 shrink-0 items-center justify-center rounded-full border border-dashed border-(--ui-border-accented) text-(--ui-text-muted)"
                    >
                      <UIcon name="i-lucide-mail" class="size-5" />
                    </div>

                    <div class="flex min-w-0 flex-col">
                      <span class="truncate font-medium">{{ invite.id }}</span>

                      <span class="text-sm text-(--ui-text-muted)">
                        Invited {{ $dayjs(invite.created).fromNow() }}
                        <span class="text-(--ui-text-dimmed)">
                          · {{ $dayjs(invite.created).format("MMM D, YYYY") }}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div class="flex shrink-0 items-center gap-3">
                    <UBadge
                      color="warning"
                      variant="subtle"
                      icon="i-lucide-clock"
                      class="hidden sm:inline-flex"
                    >
                      Pending
                    </UBadge>

                    <UButton
                      v-if="canManage"
                      color="error"
                      variant="ghost"
                      icon="i-lucide-x"
                      :disabled="personalWorkspace"
                      :loading="permissionChangeLoading === invite.id"
                      @click="cancelInvitation(invite.id)"
                    >
                      Revoke
                    </UButton>
                  </div>
                </li>
              </ul>

              <UEmpty
                v-else
                :icon="filterText ? 'i-lucide-search-x' : 'i-lucide-mail-check'"
                :title="
                  filterText ? 'No invitations found' : 'No pending invitations'
                "
                :description="
                  filterText
                    ? `Nobody matches “${filterText}”.`
                    : 'Invitations you send will show up here until they are accepted.'
                "
                variant="naked"
                class="rounded-xl border border-dashed border-(--ui-border) py-12"
              />
            </template>
          </section>
        </div>
      </UPageBody>
    </UPage>

    <UModal
      :open="!!transferTarget"
      title="Transfer ownership?"
      :description="`${transferTarget?.name ?? ''} will own this workspace, and you will become an admin. Only the new owner can transfer it back. Any requests you have made to move its collections to other workspaces can no longer be accepted.`"
      :dismissible="!transferLoading"
      :ui="{ footer: 'justify-end' }"
      @update:open="(open: boolean) => !open && (transferTarget = null)"
    >
      <template #footer>
        <UButton
          color="neutral"
          variant="ghost"
          :disabled="transferLoading"
          @click="transferTarget = null"
        >
          Cancel
        </UButton>

        <UButton
          color="error"
          :loading="transferLoading"
          @click="transferOwnership"
        >
          Transfer ownership
        </UButton>
      </template>
    </UModal>
  </UContainer>
</template>
