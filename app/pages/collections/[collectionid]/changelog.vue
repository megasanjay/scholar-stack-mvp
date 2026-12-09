<script setup lang="ts">
import { useEventListener } from "@vueuse/core";
import type { EditorSuggestionMenuItem, EditorToolbarItem } from "@nuxt/ui";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
});

const { collectionid } = useRoute().params as {
  collectionid: string;
};

const toast = useToast();
const { $dayjs } = useNuxtApp();

/* -------------------------------------------------------------------------- */
/*                                    Data                                    */
/* -------------------------------------------------------------------------- */

const { data, error } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your changelog",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

const version = computed(() => data.value?.version ?? null);

// The changelog can only be edited on an unpublished draft version
if (data.value && (!version.value || version.value.published)) {
  await navigateTo(`/collections/${collectionid}`);
}

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const canEdit = computed(
  () =>
    !collectionPermissionGetLoading.value &&
    collectionPermissionAbility.value.includes("edit"),
);

/* -------------------------------------------------------------------------- */
/*                                Editor state                                */
/* -------------------------------------------------------------------------- */

const changelog = ref(version.value?.changelog ?? "");

/**
 * The editor normalizes markdown when it loads (list markers, spacing…),
 * so compare against what the editor produced for the saved content rather
 * than the raw string from the database.
 */
const savedChangelog = ref(changelog.value);
const baselineCaptured = ref(false);

const editorRef = useTemplateRef("editorRef");

watch(
  () => editorRef.value?.editor,
  (editor) => {
    if (!editor || baselineCaptured.value) return;

    savedChangelog.value = editor.getMarkdown();
    baselineCaptured.value = true;
  },
);

const lastSaved = ref(version.value?.updated ?? null);
const saveLoading = ref(false);

const isEmpty = computed(() => changelog.value.trim() === "");

// New drafts are seeded with placeholder text, so if it's still there the
// changelog hasn't been written for this version yet
const isChangelogUnchanged = computed(() => isMockChangelog(changelog.value));

const isDirty = computed(
  () => changelog.value.trim() !== savedChangelog.value.trim(),
);

const wordCount = computed(
  () => changelog.value.trim().split(/\s+/).filter(Boolean).length,
);

const saveChangelog = async () => {
  if (!canEdit.value || isEmpty.value || saveLoading.value) return;

  saveLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/version/changelog`, {
      body: { changelog: changelog.value },
      method: "PUT",
    });

    savedChangelog.value = changelog.value;
    lastSaved.value = new Date().toISOString();

    toast.add({
      title: "Changelog saved",
      color: "success",
      description: "We've saved your changelog",
      icon: "i-lucide-circle-check",
    });
  } catch (error) {
    console.log(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't save your changelog",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saveLoading.value = false;
  }
};

defineShortcuts({
  meta_s: {
    handler: saveChangelog,
    usingInput: true,
  },
});

// Don't let unsaved edits disappear on navigation
onBeforeRouteLeave(() => {
  if (isDirty.value && !window.confirm("You have unsaved changes. Leave?")) {
    return false;
  }
});

useEventListener(
  import.meta.client ? window : null,
  "beforeunload",
  (event: BeforeUnloadEvent) => {
    if (isDirty.value) event.preventDefault();
  },
);

/* -------------------------------------------------------------------------- */
/*                               Editor options                               */
/* -------------------------------------------------------------------------- */

const toolbarItems: EditorToolbarItem[][] = [
  [
    {
      icon: "i-lucide-heading",
      tooltip: { text: "Headings" },
      content: { align: "start" },
      items: [
        {
          kind: "heading",
          level: 2,
          icon: "i-lucide-heading-2",
          label: "Heading 2",
        },
        {
          kind: "heading",
          level: 3,
          icon: "i-lucide-heading-3",
          label: "Heading 3",
        },
        { kind: "paragraph", icon: "i-lucide-pilcrow", label: "Paragraph" },
      ],
    },
  ],
  [
    {
      kind: "mark",
      mark: "bold",
      icon: "i-lucide-bold",
      tooltip: { text: "Bold" },
    },
    {
      kind: "mark",
      mark: "italic",
      icon: "i-lucide-italic",
      tooltip: { text: "Italic" },
    },
    {
      kind: "mark",
      mark: "strike",
      icon: "i-lucide-strikethrough",
      tooltip: { text: "Strikethrough" },
    },
    {
      kind: "mark",
      mark: "code",
      icon: "i-lucide-code",
      tooltip: { text: "Inline code" },
    },
    { kind: "link", icon: "i-lucide-link", tooltip: { text: "Link" } },
  ],
  [
    {
      kind: "bulletList",
      icon: "i-lucide-list",
      tooltip: { text: "Bullet list" },
    },
    {
      kind: "orderedList",
      icon: "i-lucide-list-ordered",
      tooltip: { text: "Numbered list" },
    },
    {
      kind: "blockquote",
      icon: "i-lucide-text-quote",
      tooltip: { text: "Quote" },
    },
    {
      kind: "codeBlock",
      icon: "i-lucide-square-code",
      tooltip: { text: "Code block" },
    },
  ],
  [
    { kind: "undo", icon: "i-lucide-undo", tooltip: { text: "Undo" } },
    { kind: "redo", icon: "i-lucide-redo", tooltip: { text: "Redo" } },
  ],
];

const bubbleItems: EditorToolbarItem[][] = [
  [
    { kind: "mark", mark: "bold", icon: "i-lucide-bold" },
    { kind: "mark", mark: "italic", icon: "i-lucide-italic" },
    { kind: "mark", mark: "strike", icon: "i-lucide-strikethrough" },
    { kind: "mark", mark: "code", icon: "i-lucide-code" },
    { kind: "link", icon: "i-lucide-link" },
  ],
];

const suggestionItems: EditorSuggestionMenuItem[][] = [
  [
    { type: "label", label: "Text" },
    { kind: "paragraph", label: "Paragraph", icon: "i-lucide-pilcrow" },
    {
      kind: "heading",
      level: 2,
      label: "Heading 2",
      icon: "i-lucide-heading-2",
    },
    {
      kind: "heading",
      level: 3,
      label: "Heading 3",
      icon: "i-lucide-heading-3",
    },
  ],
  [
    { type: "label", label: "Blocks" },
    { kind: "bulletList", label: "Bullet list", icon: "i-lucide-list" },
    {
      kind: "orderedList",
      label: "Numbered list",
      icon: "i-lucide-list-ordered",
    },
    { kind: "blockquote", label: "Quote", icon: "i-lucide-text-quote" },
    { kind: "codeBlock", label: "Code block", icon: "i-lucide-square-code" },
  ],
];

/* -------------------------------------------------------------------------- */
/*                          Changes in this draft                             */
/* -------------------------------------------------------------------------- */

const CHANGE_META = {
  create: {
    heading: "Added",
    iconClass: "text-(--ui-success)",
    icon: "i-lucide-circle-plus",
    label: "New",
  },
  delete: {
    heading: "Removed",
    iconClass: "text-(--ui-error)",
    icon: "i-lucide-circle-minus",
    label: "Removed",
  },
  update: {
    heading: "Updated",
    iconClass: "text-(--ui-warning)",
    icon: "i-lucide-circle-dot",
    label: "Updated",
  },
} as const;

type ChangeAction = keyof typeof CHANGE_META;

const isChangeAction = (action?: string | null): action is ChangeAction =>
  !!action && action in CHANGE_META;

const changedResources = computed(() =>
  (data.value?.resources ?? [])
    .filter((resource) => isChangeAction(resource.action))
    .map((resource) => ({
      ...resource,
      meta: CHANGE_META[resource.action as ChangeAction],
    }))
    .sort((a, b) => a.meta.heading.localeCompare(b.meta.heading)),
);

const changeCounts = computed(() => ({
  create: changedResources.value.filter((r) => r.action === "create").length,
  delete: changedResources.value.filter((r) => r.action === "delete").length,
  update: changedResources.value.filter((r) => r.action === "update").length,
}));

const resourceLine = (resource: {
  title: string;
  versionLabel: string | null;
}) =>
  `- ${resource.title || "Untitled resource"}${
    resource.versionLabel ? ` (${resource.versionLabel})` : ""
  }`;

/** A markdown outline of the resource changes, grouped by kind of change */
const draftFromChanges = computed(() =>
  (["create", "update", "delete"] as const)
    .map((action) => {
      const lines = changedResources.value
        .filter((resource) => resource.action === action)
        .map(resourceLine);

      return lines.length
        ? `## ${CHANGE_META[action].heading}\n\n${lines.join("\n")}`
        : "";
    })
    .filter(Boolean)
    .join("\n\n"),
);

const TEMPLATE = `## Summary

Describe what's new in this version and why it matters.

## Added

-

## Updated

-

## Removed

- `;

/* -------------------------------------------------------------------------- */
/*                                Autogenerate                                */
/* -------------------------------------------------------------------------- */

const canAutogenerate = computed(
  () => !!data.value && hasDetectedChanges(data.value),
);

/** Replace the changelog with one written from the detected changes */
const autogenerateChangelog = () => {
  if (!data.value || !canEdit.value) return;

  // Placeholder text can go without asking; real writing can't
  if (
    !isEmpty.value &&
    !isChangelogUnchanged.value &&
    !window.confirm(
      "Replace the current changelog with one generated from the detected changes?",
    )
  ) {
    return;
  }

  changelog.value = generateChangelog(data.value);
};

const insertContent = (markdown: string) => {
  changelog.value = isEmpty.value
    ? markdown
    : `${changelog.value.trimEnd()}\n\n${markdown}`;
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Changelog"
        description="Summarize what changed in this version. The changelog is shown with the version on the public catalog page once it's published."
      >
        <template #links>
          <div class="flex items-center gap-3">
            <span
              v-if="isDirty"
              class="flex items-center gap-1.5 text-sm text-(--ui-warning)"
            >
              <span class="size-1.5 rounded-full bg-(--ui-warning)" />
              Unsaved changes
            </span>

            <UTooltip
              v-else-if="lastSaved"
              :text="$dayjs(lastSaved).format('MMMM D, YYYY - h:mm A')"
            >
              <span
                class="flex items-center gap-1.5 text-sm text-(--ui-text-muted)"
              >
                <UIcon name="i-lucide-cloud-check" class="size-4" />
                Saved {{ $dayjs(lastSaved).fromNow() }}
              </span>
            </UTooltip>

            <UTooltip
              :text="
                canAutogenerate
                  ? 'Write a changelog from the changes detected since the previous release'
                  : 'No changes detected since the previous release'
              "
            >
              <UButton
                size="lg"
                color="neutral"
                variant="outline"
                icon="i-lucide-wand-sparkles"
                :disabled="!canEdit || !canAutogenerate"
                @click="autogenerateChangelog"
              >
                Autogenerate
              </UButton>
            </UTooltip>

            <UTooltip :kbds="['meta', 'S']" text="Save">
              <UButton
                size="lg"
                color="primary"
                icon="i-lucide-save"
                :loading="saveLoading"
                :disabled="!canEdit || !isDirty || isEmpty"
                @click="saveChangelog"
              >
                Save changelog
              </UButton>
            </UTooltip>
          </div>
        </template>
      </UPageHeader>

      <UPageBody>
        <UAlert
          v-if="!collectionPermissionGetLoading && !canEdit"
          color="neutral"
          variant="subtle"
          icon="i-lucide-lock"
          title="View only"
          description="You need editor access to this collection to change the changelog."
          class="mb-6"
        />

        <UAlert
          v-if="isChangelogUnchanged"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="
            data?.hasPublishedVersion
              ? 'No changes detected since the previous release'
              : 'No changes detected since this draft was created'
          "
          description="Update the changelog to describe what changed in this version before publishing."
          :actions="
            canEdit && canAutogenerate
              ? [
                  {
                    label: 'Autogenerate from changes',
                    icon: 'i-lucide-wand-sparkles',
                    color: 'warning',
                    variant: 'solid',
                    onClick: autogenerateChangelog,
                  },
                ]
              : undefined
          "
          class="mb-6"
        />

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <!-- Editor -->
          <UCard
            class="lg:col-span-2"
            :ui="{ header: 'p-2 sm:px-2', body: 'p-0 sm:p-0' }"
          >
            <template #header>
              <UEditorToolbar
                v-if="editorRef?.editor"
                :editor="editorRef.editor"
                :items="toolbarItems"
                class="overflow-x-auto"
              />
            </template>

            <div class="relative">
              <UEditor
                ref="editorRef"
                v-model="changelog"
                content-type="markdown"
                :editable="canEdit"
                placeholder="Write about the changes in this version, or type / for blocks…"
                :image="false"
                :mention="false"
                class="min-h-96 w-full"
                :ui="{ base: 'min-h-96 px-6 py-5 sm:px-8' }"
              >
                <template #default="{ editor }">
                  <UEditorToolbar
                    :editor="editor"
                    :items="bubbleItems"
                    layout="bubble"
                  />

                  <UEditorSuggestionMenu
                    :editor="editor"
                    :items="suggestionItems"
                  />
                </template>
              </UEditor>

              <!-- Starting points for an empty changelog -->
              <div
                v-if="isEmpty && canEdit"
                class="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-6"
              >
                <div
                  class="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-dashed border-(--ui-border) bg-(--ui-bg) p-3"
                >
                  <span class="text-sm text-(--ui-text-muted)">
                    Start from
                  </span>

                  <UButton
                    color="neutral"
                    variant="outline"
                    size="sm"
                    icon="i-lucide-layout-template"
                    @click="insertContent(TEMPLATE)"
                  >
                    A template
                  </UButton>

                  <UButton
                    v-if="canAutogenerate"
                    color="neutral"
                    variant="outline"
                    size="sm"
                    icon="i-lucide-wand-sparkles"
                    @click="autogenerateChangelog"
                  >
                    This draft's changes
                  </UButton>
                </div>
              </div>
            </div>

            <template #footer>
              <div
                class="flex items-center justify-between gap-2 text-xs text-(--ui-text-dimmed)"
              >
                <span class="flex items-center gap-1.5">
                  <UIcon name="i-simple-icons-markdown" class="size-3.5" />
                  Saved as Markdown
                </span>

                <span class="tabular-nums">
                  {{ wordCount }} {{ wordCount === 1 ? "word" : "words" }}
                </span>
              </div>
            </template>
          </UCard>

          <!-- Sidebar -->
          <div class="flex flex-col gap-6">
            <UCard>
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-semibold">Draft version</h2>

                  <UBadge color="warning" variant="subtle" size="sm">
                    Unpublished
                  </UBadge>
                </div>
              </template>

              <dl class="flex flex-col gap-2 text-sm">
                <div class="flex justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Version</dt>

                  <dd class="truncate font-medium">
                    {{ version?.name || "Not set yet" }}
                  </dd>
                </div>

                <div v-if="version?.created" class="flex justify-between gap-4">
                  <dt class="text-(--ui-text-muted)">Started</dt>

                  <dd>{{ $dayjs(version.created).format("MMM D, YYYY") }}</dd>
                </div>
              </dl>

              <UButton
                :to="`/collections/${collectionid}/publish`"
                color="neutral"
                variant="soft"
                block
                trailing-icon="i-lucide-arrow-right"
                class="mt-4"
              >
                Review and publish
              </UButton>
            </UCard>

            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-semibold">Changes in this draft</h2>

                  <UButton
                    v-if="changedResources.length && canEdit"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    icon="i-lucide-text-cursor-input"
                    @click="insertContent(draftFromChanges)"
                  >
                    Insert
                  </UButton>
                </div>
              </template>

              <div
                v-if="!changedResources.length"
                class="flex flex-col items-center gap-2 px-4 py-8 text-center"
              >
                <UIcon
                  name="i-lucide-git-compare"
                  class="size-6 text-(--ui-text-dimmed)"
                />

                <p class="text-sm text-(--ui-text-muted)">
                  No resources have been added, updated or removed yet.
                </p>
              </div>

              <template v-else>
                <div
                  class="flex gap-4 border-b border-(--ui-border) px-4 py-3 text-xs sm:px-6"
                >
                  <span
                    v-for="(count, action) in changeCounts"
                    :key="action"
                    class="flex items-center gap-1.5"
                  >
                    <UIcon
                      :name="CHANGE_META[action].icon"
                      class="size-3.5"
                      :class="CHANGE_META[action].iconClass"
                    />

                    <span class="font-medium tabular-nums">{{ count }}</span>

                    <span class="text-(--ui-text-muted)">
                      {{ CHANGE_META[action].label.toLowerCase() }}
                    </span>
                  </span>
                </div>

                <ul
                  class="max-h-80 divide-y divide-(--ui-border) overflow-y-auto"
                >
                  <li
                    v-for="resource in changedResources"
                    :key="resource.id"
                    class="flex items-center gap-3 px-4 py-2.5 sm:px-6"
                  >
                    <UIcon
                      :name="resource.meta.icon"
                      class="size-4 shrink-0"
                      :class="resource.meta.iconClass"
                    />

                    <ULink
                      :to="`/collections/${collectionid}/resources/${resource.id}`"
                      class="min-w-0 flex-1 truncate text-sm"
                      :class="{
                        'text-(--ui-text-muted) line-through':
                          resource.action === 'delete',
                      }"
                    >
                      {{ resource.title || "Untitled resource" }}
                    </ULink>

                    <span
                      v-if="resource.versionLabel"
                      class="shrink-0 font-mono text-xs text-(--ui-text-dimmed)"
                    >
                      {{ resource.versionLabel }}
                    </span>
                  </li>
                </ul>
              </template>
            </UCard>
          </div>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
