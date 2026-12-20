<script setup lang="ts">
import { z } from "zod";
import { useClipboard } from "@vueuse/core";
import type { FormSubmitEvent } from "#ui/types";

definePageMeta({ skeleton: "list" });

const toast = useToast();
const route = useRoute();
const { user } = useUserSession();

const { workspaceid } = route.params as { workspaceid: string };

const [{ data, error, refresh }, { data: activity }] = await Promise.all([
  useFetch(`/api/workspaces/${workspaceid}/agent-tokens`),
  useFetch(`/api/workspaces/${workspaceid}/agent-activity`),
]);

if (error.value) {
  console.error(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load this workspace's agents",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo(`/workspaces/${workspaceid}/settings`);
}

const tokens = computed(() => data.value?.tokens ?? []);
const canUseAllCollections = computed(
  () => data.value?.canUseAllCollections ?? false,
);

const collectionOptions = computed(() =>
  (data.value?.collections ?? []).map(({ id, title }) => ({
    label: title,
    value: id,
  })),
);

const canCreate = computed(
  () => canUseAllCollections.value || collectionOptions.value.length > 0,
);

const isExpired = (expires: string) => new Date(expires) <= new Date();

const expiresSoon = (expires: string) =>
  !isExpired(expires) &&
  new Date(expires).getTime() - Date.now() <=
    AGENT_EXPIRY_REMINDER_DAYS * 24 * 60 * 60 * 1000;

const scopeLabel = (token: (typeof tokens.value)[number]) => {
  if (token.allCollections) return "All collections";

  return token.collectionCount === 1
    ? "1 collection"
    : `${token.collectionCount} collections`;
};

/**
 * Create
 */
const SCOPES = [
  { label: "Only the collections I choose", value: "selected" },
  {
    label: "Every collection in this workspace",
    description: "Including ones added later.",
    value: "all",
  },
];

const lifetimeOptions = AGENT_TOKEN_LIFETIMES.map((days) => ({
  label: days === 365 ? "1 year" : `${days} days`,
  value: days,
}));

const schema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name the agent")
      .max(
        MAX_AGENT_TOKEN_NAME_LENGTH,
        `Must be ${MAX_AGENT_TOKEN_NAME_LENGTH} characters or fewer`,
      ),
    collectionIds: z.array(z.number()),
    expiresInDays: z.literal(AGENT_TOKEN_LIFETIMES),
    scope: z.enum(["selected", "all"]),
  })
  .refine((value) => value.scope === "all" || value.collectionIds.length > 0, {
    error: "Choose at least one collection",
    path: ["collectionIds"],
  });

type Schema = z.output<typeof schema>;

const emptyForm = (): Schema => ({
  name: "",
  collectionIds: [],
  expiresInDays: 90,
  scope: "selected",
});

const state = reactive<Schema>(emptyForm());

const createOpen = ref(false);
const createLoading = ref(false);
const newToken = ref("");

const { copied, copy } = useClipboard();

// Cleared when reopened rather than on close, so it doesn't flash back to the
// form while the modal animates out
const openCreate = () => {
  Object.assign(state, emptyForm());
  newToken.value = "";
  createOpen.value = true;
};

const createToken = async (event: FormSubmitEvent<Schema>) => {
  createLoading.value = true;

  const { name, collectionIds, expiresInDays, scope } = event.data;

  try {
    const { token } = await $fetch(
      `/api/workspaces/${workspaceid}/agent-tokens`,
      {
        body: {
          name,
          allCollections: scope === "all",
          collectionIds: scope === "all" ? [] : collectionIds,
          expiresInDays,
        },
        method: "POST",
      },
    );

    newToken.value = token;

    await refresh();
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't create the agent token",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    createLoading.value = false;
  }
};

/**
 * Revoke
 */
const revokeTarget = ref<{ id: string; name: string } | null>(null);
const revokeLoading = ref(false);

const revokeToken = async () => {
  if (!revokeTarget.value) return;

  revokeLoading.value = true;

  try {
    await $fetch(
      `/api/workspaces/${workspaceid}/agent-tokens/${revokeTarget.value.id}`,
      { method: "DELETE" },
    );

    revokeTarget.value = null;

    await refresh();

    toast.add({
      title: "Agent access revoked",
      color: "success",
      description: "Its token no longer works.",
      icon: "i-lucide-circle-check",
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't revoke the agent's access",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    revokeLoading.value = false;
  }
};
</script>

<template>
  <div class="flex flex-col gap-8">
    <section
      class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
    >
      <div
        class="flex flex-col gap-4 px-6 pt-5 pb-4 sm:flex-row sm:items-start sm:justify-between"
      >
        <div class="flex flex-col gap-1">
          <h2 class="text-lg font-semibold">Agents</h2>

          <p class="text-sm text-(--ui-text-muted)">
            Let your own AI agent or script keep collections up to date. Agents
            can only edit drafts; a person always publishes.
            <ULink to="/docs#agents" class="text-(--ui-primary) underline">
              How it works
            </ULink>
          </p>
        </div>

        <UTooltip
          :disabled="canCreate"
          text="You need edit access to a collection first"
        >
          <UButton
            icon="i-lucide-plus"
            class="shrink-0"
            :disabled="!canCreate"
            @click="openCreate"
          >
            Add agent
          </UButton>
        </UTooltip>
      </div>

      <UEmpty
        v-if="!tokens.length"
        icon="i-lucide-bot"
        title="No agents yet"
        description="Add one to get a token your agent can use."
        variant="naked"
        class="mx-6 mb-6 rounded-xl border border-dashed border-(--ui-border) py-12"
      />

      <ul
        v-else
        class="divide-y divide-(--ui-border) border-t border-(--ui-border)"
      >
        <li
          v-for="token in tokens"
          :key="token.id"
          class="flex items-center gap-4 px-6 py-4"
        >
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <div class="flex min-w-0 items-center gap-2">
              <span class="truncate font-medium">{{ token.name }}</span>

              <UBadge
                v-if="isExpired(token.expires)"
                color="warning"
                variant="subtle"
                size="sm"
              >
                Expired
              </UBadge>

              <UBadge
                v-else-if="expiresSoon(token.expires)"
                color="warning"
                variant="subtle"
                size="sm"
              >
                Expires soon
              </UBadge>
            </div>

            <span class="text-sm text-(--ui-text-muted)">
              {{ scopeLabel(token) }} · acts as
              {{ token.owner.id === user?.id ? "you" : token.owner.name }}
            </span>

            <span class="text-xs text-(--ui-text-dimmed)">
              Token ends in {{ token.hint }} ·
              {{ isExpired(token.expires) ? "expired" : "expires" }}
              {{ $dayjs(token.expires).format("MMM D, YYYY") }} ·
              {{
                token.lastUsed
                  ? `last used ${displayDateDifference(token.lastUsed)} ago`
                  : "never used"
              }}
            </span>
          </div>

          <UButton
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            class="shrink-0"
            @click="revokeTarget = { id: token.id, name: token.name }"
          >
            Revoke
          </UButton>
        </li>
      </ul>
    </section>

    <section
      class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
    >
      <div class="flex flex-col gap-1 px-6 pt-5 pb-4">
        <h2 class="text-lg font-semibold">Recent agent activity</h2>

        <p class="text-sm text-(--ui-text-muted)">
          The latest changes agents made to drafts in this workspace.
        </p>
      </div>

      <UEmpty
        v-if="!activity?.length"
        icon="i-lucide-activity"
        title="No agent activity yet"
        description="Changes your agents make to drafts will show up here."
        variant="naked"
        class="mx-6 mb-6 rounded-xl border border-dashed border-(--ui-border) py-12"
      />

      <ul
        v-else
        class="divide-y divide-(--ui-border) border-t border-(--ui-border)"
      >
        <li
          v-for="entry in activity"
          :key="entry.id"
          class="flex flex-col gap-0.5 px-6 py-3 text-sm"
        >
          <span>
            <span class="font-medium">{{ entry.agentName }}</span>
            {{ activityLabel(entry.action) }} in
            <ULink
              :to="`/collections/${entry.collection.id}`"
              class="text-(--ui-primary) underline"
            >
              {{ entry.collection.title }}
            </ULink>
          </span>

          <span class="line-clamp-2 text-(--ui-text-muted)">
            {{ entry.summary }}
          </span>

          <span class="text-xs text-(--ui-text-dimmed)">
            {{ displayDateDifference(entry.created) }} ago
          </span>
        </li>
      </ul>
    </section>

    <UModal
      v-model:open="createOpen"
      :title="newToken ? 'Copy the token now' : 'Add an agent'"
      :dismissible="!createLoading && !newToken"
    >
      <template #body>
        <div v-if="newToken" class="flex flex-col gap-4">
          <UAlert
            color="warning"
            variant="subtle"
            icon="i-lucide-key-round"
            title="You won't see this token again"
            description="Keep it secret: anyone who has it can edit these drafts as you."
          />

          <div class="flex gap-2">
            <UInput
              :model-value="newToken"
              readonly
              aria-label="Agent token"
              class="flex-1 font-mono"
            />

            <UButton
              color="neutral"
              variant="outline"
              :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
              @click="copy(newToken)"
            >
              {{ copied ? "Copied" : "Copy" }}
            </UButton>
          </div>

          <p class="text-sm text-(--ui-text-muted)">
            Store it as a secret where your agent runs, then give the agent
            these instructions:
            <ULink
              to="/agents.md"
              external
              target="_blank"
              class="text-(--ui-primary) underline"
            >
              agents.md
            </ULink>
          </p>

          <UButton class="self-end" @click="createOpen = false">Done</UButton>
        </div>

        <UForm
          v-else
          :schema="schema"
          :state="state"
          class="flex flex-col gap-5"
          @submit="createToken"
        >
          <UFormField
            label="Name"
            name="name"
            help="Shown next to the changes it makes."
            required
          >
            <UInput
              v-model="state.name"
              placeholder="e.g. Weekly paper finder"
              :maxlength="MAX_AGENT_TOKEN_NAME_LENGTH"
              autocomplete="off"
              class="w-full"
            />
          </UFormField>

          <UFormField
            v-if="canUseAllCollections"
            label="What it can edit"
            name="scope"
          >
            <URadioGroup v-model="state.scope" :items="SCOPES" />
          </UFormField>

          <UFormField
            v-if="state.scope === 'selected'"
            label="Collections"
            name="collectionIds"
            required
          >
            <USelectMenu
              v-model="state.collectionIds"
              :items="collectionOptions"
              value-key="value"
              multiple
              placeholder="Choose collections"
              class="w-full"
            />
          </UFormField>

          <UFormField label="Expires after" name="expiresInDays">
            <USelect
              v-model="state.expiresInDays"
              :items="lifetimeOptions"
              class="w-full"
            />
          </UFormField>

          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              :disabled="createLoading"
              @click="createOpen = false"
            >
              Cancel
            </UButton>

            <UButton type="submit" :loading="createLoading">
              Create token
            </UButton>
          </div>
        </UForm>
      </template>
    </UModal>

    <UModal
      :open="!!revokeTarget"
      title="Revoke this agent's access?"
      :description="`&quot;${revokeTarget?.name ?? ''}&quot; will stop working right away. Changes it already made stay in the drafts.`"
      :dismissible="!revokeLoading"
      :ui="{ footer: 'justify-end' }"
      @update:open="(open: boolean) => !open && (revokeTarget = null)"
    >
      <template #footer>
        <UButton
          color="neutral"
          variant="ghost"
          :disabled="revokeLoading"
          @click="revokeTarget = null"
        >
          Cancel
        </UButton>

        <UButton color="error" :loading="revokeLoading" @click="revokeToken">
          Revoke
        </UButton>
      </template>
    </UModal>
  </div>
</template>
