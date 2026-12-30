<script setup lang="ts">
import { z } from "zod";
import { useClipboard } from "@vueuse/core";
import type { FormSubmitEvent } from "#ui/types";

import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";
import LICENSE_JSON from "@/assets/json/license.json";

definePageMeta({ skeleton: "form" });

const toast = useToast();

const { collectionid } = useRoute().params as { collectionid: string };

const DESCRIPTION_MAX = 350;

const COLLECTION_TYPE_DESCRIPTIONS: Record<string, string> = {
  organization: "Work from a team, group or institution",
  other: "Anything that doesn't fit the other types",
  person: "One person's work across projects",
  project:
    "Everything behind one piece of work, such as a study, book or story",
};

const collectionTypeOptions = COLLECTION_TYPE_JSON;

const {
  data: collection,
  error,
  refresh: refreshCollection,
} = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
  { key: `collection-${collectionid}` },
);

if (error.value) {
  console.error(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your collection details",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

const {
  collectionPermission,
  collectionPermissionGetLoading,
  workspacePermission,
} = await useCollectionPermission(collectionid);

const isAdmin = computed(() => collectionPermission.value === "admin");

const isWorkspaceOwner = computed(() => workspacePermission.value === "owner");

const hasUnpublishedChanges = computed(
  () => !!collection.value?.hasUnpublishedChanges,
);

const hasPublishedVersion = computed(
  () => !!collection.value?.hasPublishedVersion,
);

const statusBadge = computed(() => {
  if (!hasPublishedVersion.value) {
    return { color: "neutral" as const, label: "Not published" };
  }

  if (hasUnpublishedChanges.value) {
    return { color: "warning" as const, label: "Unpublished changes" };
  }

  return { color: "success" as const, label: "Published" };
});

const typeMeta = computed(() =>
  collectionTypeOptions.find(
    (option) => option.value === collection.value?.type,
  ),
);

/**
 * Collection image
 */
const collectionStore = useCollectionStore();

const imageChanged = async (imageUrl: string) => {
  // Keep the header's collection switcher in sync without a full reload
  const cached = collectionStore.collections.find(
    (c) => c.id === Number(collectionid),
  );

  if (cached) cached.imageUrl = imageUrl;

  await refreshCollection();
};

/**
 * Details form
 */
const KEYWORDS_MAX = 25;

// Which extra fields each collection type uses. Fields a type leaves out keep
// their saved values, so switching type back doesn't lose them
const TYPE_FIELDS: Record<
  string,
  { career?: boolean; dates?: boolean; funding?: boolean; license?: boolean }
> = {
  organization: {},
  other: { funding: true, license: true },
  person: { career: true },
  project: { dates: true, funding: true, license: true },
};

const SUBJECT_FIELD: Record<
  string,
  { help: string; label: string; placeholder: string }
> = {
  organization: {
    help: "The organization's Research Organization Registry ID.",
    label: "ROR ID",
    placeholder: "e.g. 03yrm5c26",
  },
  person: {
    help: "Who this collection is about. Pasting the orcid.org link works too.",
    label: "ORCID iD",
    placeholder: "e.g. 0000-0002-5355-2576",
  },
};

const KEYWORDS_LABEL: Record<string, string> = {
  organization: "Topics",
  person: "Interests",
};

const WEBSITE_LABEL: Record<string, string> = {
  organization: "Website",
  person: "Homepage",
  project: "Project website",
};

const fundingSchema = z.object({
  funderName: z.string().trim().min(1, "Funder name is required"),
  funderIdentifier: z.string().trim(),
  awardNumber: z.string().trim(),
  awardTitle: z.string().trim(),
});

/** A year, with an optional month and day; empty when not set */
const partialDateSchema = z
  .string()
  .refine((value) => value === "" || isPartialDate(value), {
    error: "Enter a valid date",
  });

const partialMonthSchema = z
  .string()
  .refine((value) => value === "" || isPartialMonth(value), {
    error: "Enter a valid year and month",
  });

const careerSchema = z.array(
  z
    .object({
      endDate: partialMonthSchema,
      startDate: partialMonthSchema,
      text: z
        .string()
        .trim()
        .min(1, "Enter a description, or remove this entry")
        .max(MAX_CAREER_TEXT_LENGTH),
    })
    .refine(
      ({ endDate, startDate }) => isPartialDateRange(startDate, endDate),
      {
        error: "End must be on or after the start",
        path: ["endDate"],
      },
    ),
);

const schema = z
  .object({
    title: z.string().trim().min(1, "Title is required"),
    autoChangelog: z.boolean(),
    description: z
      .string()
      .trim()
      .max(
        DESCRIPTION_MAX,
        `Description must be ${DESCRIPTION_MAX} characters or fewer`,
      ),
    type: z.string().min(1, "Select a collection type"),
    subjectIdentifier: z.string().trim(),
    keywords: z
      .array(z.string())
      .max(KEYWORDS_MAX, `Add at most ${KEYWORDS_MAX} keywords`),
    license: z.string(),
    websiteUrl: z
      .string()
      .trim()
      .refine((value) => value === "" || isSafeHttpUrl(value), {
        message: "Enter a full http:// or https:// address",
      }),
    startDate: partialDateSchema,
    endDate: partialDateSchema,
    fundingReferences: z.array(fundingSchema),
    education: careerSchema,
    positions: careerSchema,
  })
  .superRefine((value, ctx) => {
    const identifierType = SUBJECT_IDENTIFIER_TYPES[value.type];

    if (
      identifierType &&
      normalizeSubjectIdentifier(value.type, value.subjectIdentifier) === false
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          identifierType === "orcid"
            ? "Enter a valid ORCID iD, like 0000-0002-1825-0097. Check it for typos"
            : "Enter a valid ROR ID, like 03yrm5c26. Check it for typos",
        path: ["subjectIdentifier"],
      });
    }

    if (!isPartialDateRange(value.startDate, value.endDate)) {
      ctx.addIssue({
        code: "custom",
        message: "End date must be on or after the start date",
        path: ["endDate"],
      });
    }
  });

type Schema = z.output<typeof schema>;

const toCareerForm = (entries: CareerEntry[] = []): CareerFormEntry[] =>
  entries.map(({ endDate, startDate, text }) => ({
    endDate: endDate ?? "",
    startDate: startDate ?? "",
    text,
  }));

const fromCareerForm = (entries: CareerFormEntry[]): CareerEntry[] =>
  entries.map(({ endDate, startDate, text }) => ({
    endDate: endDate || null,
    startDate: startDate || null,
    text: text.trim(),
  }));

const savedState = (): Schema => ({
  title: collection.value?.title ?? "",
  autoChangelog: collection.value?.autoChangelog ?? false,
  description: collection.value?.description ?? "",
  type: collection.value?.type ?? "",
  subjectIdentifier: collection.value?.subjectIdentifier ?? "",
  keywords: [...(collection.value?.keywords ?? [])],
  license: collection.value?.license ?? "",
  websiteUrl: collection.value?.websiteUrl ?? "",
  startDate: collection.value?.startDate ?? "",
  endDate: collection.value?.endDate ?? "",
  fundingReferences: (collection.value?.fundingReferences ?? []).map(
    ({ awardNumber, awardTitle, funderIdentifier, funderName }) => ({
      awardNumber,
      awardTitle,
      funderIdentifier,
      funderName,
    }),
  ),
  education: toCareerForm(collection.value?.education),
  positions: toCareerForm(collection.value?.positions),
});

/**
 * Saved values, with any empty optional field filled from mock data so every
 * field can be previewed. Saving keeps the mocks; Reset goes back to the saved
 * values
 */
const initialState = (): Schema => {
  const saved = savedState();
  const mock = mockCollectionDetails(saved.type);

  return {
    ...saved,
    subjectIdentifier: saved.subjectIdentifier || mock.subjectIdentifier,
    keywords: saved.keywords.length ? saved.keywords : mock.keywords,
    license: saved.license || mock.license,
    websiteUrl: saved.websiteUrl || mock.websiteUrl,
    startDate: saved.startDate || mock.startDate,
    endDate: saved.endDate || mock.endDate,
    fundingReferences: saved.fundingReferences.length
      ? saved.fundingReferences
      : mock.fundingReferences,
    education: saved.education.length
      ? saved.education
      : toCareerForm(mock.education),
    positions: saved.positions.length
      ? saved.positions
      : toCareerForm(mock.positions),
  };
};

const state = reactive<Schema>(initialState());

const typeFields = computed(() => TYPE_FIELDS[state.type] ?? {});

// The type picked in the form, which may not be saved yet
const selectedTypeLabel = computed(
  () =>
    collectionTypeOptions.find((option) => option.value === state.type)
      ?.label ?? "collection",
);
const subjectField = computed(() => SUBJECT_FIELD[state.type]);

const detailsForm = useTemplateRef("detailsForm");

// An ORCID entered for a person isn't valid for an organization, and the other
// way around, so check it as soon as the type is picked
watch(
  () => state.type,
  async () => {
    await nextTick();
    await detailsForm.value?.validate({
      name: "subjectIdentifier",
      silent: true,
    });
  },
);

/** Trim text fields so stray spaces don't count as a change */
const comparable = (value: Schema) =>
  JSON.stringify({
    ...value,
    title: value.title.trim(),
    description: value.description.trim(),
    subjectIdentifier: value.subjectIdentifier.trim(),
    websiteUrl: value.websiteUrl.trim(),
    fundingReferences: value.fundingReferences.map((funding) => ({
      awardNumber: funding.awardNumber.trim(),
      awardTitle: funding.awardTitle.trim(),
      funderIdentifier: funding.funderIdentifier.trim(),
      funderName: funding.funderName.trim(),
    })),
    education: fromCareerForm(value.education),
    positions: fromCareerForm(value.positions),
  });

const isDirty = computed(() => comparable(state) !== comparable(savedState()));

const resetForm = () => {
  Object.assign(state, savedState());

  // The rows were replaced, so their lookups no longer apply
  for (const lookup of funderLookups.values()) clearTimeout(lookup.timer);
  funderLookups.clear();
};

const addFunding = () => {
  state.fundingReferences.push({
    awardNumber: "",
    awardTitle: "",
    funderIdentifier: "",
    funderName: "",
  });
};

const removeFunding = (index: number) => {
  const [removed] = state.fundingReferences.splice(index, 1);

  if (removed) resetFunderLookup(removed);
};

/**
 * ROR lookup for each funding row. Keyed by the row itself (not its index) so
 * removing a row doesn't hand its status to the next one
 */
type FundingRow = Schema["fundingReferences"][number];

interface FunderLookup {
  message: string;
  request: number;
  status: "idle" | "loading" | "found" | "error";
  timer?: ReturnType<typeof setTimeout>;
}

const funderLookups = reactive(new Map<FundingRow, FunderLookup>());

const funderLookup = (funding: FundingRow): FunderLookup => {
  const key = toRaw(funding);

  if (!funderLookups.has(key)) {
    funderLookups.set(key, { message: "", request: 0, status: "idle" });
  }

  return funderLookups.get(key)!;
};

const IDLE_LOOKUP: FunderLookup = { message: "", request: 0, status: "idle" };

/** Read-only, for the template: rendering must not add map entries */
const funderLookupState = (funding: FundingRow) =>
  funderLookups.get(toRaw(funding)) ?? IDLE_LOOKUP;

const resetFunderLookup = (funding: FundingRow) => {
  const lookup = funderLookup(funding);

  lookup.request += 1;
  clearTimeout(lookup.timer);
  lookup.message = "";
  lookup.status = "idle";
};

/** A bare ROR ID from an ID or a pasted ror.org link, or null */
const funderRorId = (value: string) => {
  const trimmed = value.trim();
  const detected = detectIdentifier(trimmed);
  const identifier = (
    detected?.identifierType === "ror" ? detected.identifier : trimmed
  ).toLowerCase();

  return validateIdentifier("ror", identifier) === null ? identifier : null;
};

/** Fetch the funder's ROR record and fill in its name */
const lookupFunder = async (funding: FundingRow) => {
  const lookup = funderLookup(funding);

  clearTimeout(lookup.timer);

  const rorId = funderRorId(funding.funderIdentifier);

  if (!rorId) {
    lookup.status = "error";
    lookup.message = "Enter a ROR ID like 01cwqze88 or a ror.org link";

    return;
  }

  const request = ++lookup.request;

  lookup.status = "loading";
  lookup.message = "";

  try {
    const organization = await $fetch<RorOrganization>(
      `/api/utils/ror/${rorId}`,
    );

    if (request !== lookup.request) return;

    funding.funderName = organization.name;
    funding.funderIdentifier = `https://ror.org/${rorId}`;

    const place = [organization.city, organization.country]
      .filter(Boolean)
      .join(", ");

    lookup.status = "found";
    lookup.message = `Filled in from ROR: ${organization.name}${place ? ` (${place})` : ""}`;
  } catch (error) {
    if (request !== lookup.request) return;

    const statusCode = (error as { statusCode?: number }).statusCode;

    lookup.status = "error";
    lookup.message =
      statusCode === 404
        ? "No ROR record was found for this ID. Check it, or enter the funder name yourself."
        : "We couldn't reach ROR right now. You can still enter the funder name yourself.";
  }
};

/** Look up automatically once a complete ROR ID is typed or pasted */
const onFunderIdentifierInput = (funding: FundingRow) => {
  resetFunderLookup(funding);

  if (funderRorId(funding.funderIdentifier)) {
    funderLookup(funding).timer = setTimeout(() => lookupFunder(funding), 400);
  }
};

/** DataCite wants the funder identifier's scheme alongside it */
const funderIdentifierType = (identifier: string) => {
  if (!identifier) return "";

  if (/ror\.org\/|^0[a-z0-9]{6}\d{2}$/i.test(identifier)) return "ROR";

  if (/10\.13039\//.test(identifier)) return "Crossref Funder ID";

  return "Other";
};

const saveLoading = ref(false);

/** Saving only touches the draft, so say what it takes to go public */
const publishReminder = () => {
  if (!hasUnpublishedChanges.value) return "Your changes have been saved.";

  return hasPublishedVersion.value
    ? "Your changes are saved to the draft. Publish a new version to update the public one."
    : "Your changes are saved to the draft. Publish it when you're ready to make it public.";
};

const updateCollectionDetails = async (event: FormSubmitEvent<Schema>) => {
  saveLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}`, {
      body: {
        title: event.data.title,
        autoChangelog: event.data.autoChangelog,
        description: event.data.description,
        type: event.data.type,
        subjectIdentifier: event.data.subjectIdentifier,
        keywords: event.data.keywords,
        license: event.data.license,
        websiteUrl: event.data.websiteUrl,
        startDate: event.data.startDate || null,
        endDate: event.data.endDate || null,
        fundingReferences: event.data.fundingReferences.map((funding) => ({
          ...funding,
          funderIdentifierType: funderIdentifierType(funding.funderIdentifier),
        })),
        education: fromCareerForm(event.data.education),
        positions: fromCareerForm(event.data.positions),
      },
      method: "PUT",
    });

    // The header and sub menu fetch the collection under their own keys
    await refreshNuxtData();
    resetForm();

    toast.add({
      title: "Collection updated",
      color: "success",
      description: publishReminder(),
      icon: "i-lucide-circle-check",
      actions: hasUnpublishedChanges.value
        ? [
            {
              label: "Review and publish",
              icon: "i-lucide-rocket",
              color: "neutral",
              variant: "outline",
              to: `/collections/${collectionid}/publish`,
            },
          ]
        : [],
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't update your collection details",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saveLoading.value = false;
  }
};

/**
 * Collection info
 */
const { copy: copyCollectionId, copied: collectionIdCopied } = useClipboard();
const { copy: copyVersionId, copied: versionIdCopied } = useClipboard();

/**
 * Reset draft
 */
const resetModalOpen = ref(false);
const resetLoading = ref(false);

const resetDraftVersion = async () => {
  resetLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/version`, {
      method: "DELETE",
    });

    await refreshNuxtData();
    resetForm();

    resetModalOpen.value = false;

    toast.add({
      title: "Draft reset",
      color: "success",
      description: hasPublishedVersion.value
        ? "The draft now matches the last published version."
        : "The draft has been cleared.",
      icon: "i-lucide-circle-check",
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't reset the draft version",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    resetLoading.value = false;
  }
};

/**
 * Move collection
 *
 * The owner of the current workspace can ask to move it into another
 * workspace they belong to. That workspace's owners and admins approve it,
 * unless the requester is one of them, in which case it moves right away.
 */
const { data: workspaces } = await useFetch("/api/workspaces", {});

const { data: pendingMove, refresh: refreshPendingMove } = await useFetch(
  `/api/collections/${collectionid}/move-request`,
  { immediate: isAdmin.value, watch: false },
);

const moveTargetOptions = computed(() =>
  (workspaces.value || [])
    .filter((workspace) => workspace.id !== collection.value?.workspaceId)
    .map((workspace) => ({
      label: workspace.title,
      value: workspace.id,
      icon:
        workspace.type === "personal" ? "i-lucide-user" : "i-lucide-building",
      needsApproval: workspace.role === "member",
    })),
);

const moveModalOpen = ref(false);
const moveLoading = ref(false);
const cancelMoveLoading = ref(false);
const moveTargetWorkspaceId = ref<string | undefined>(undefined);

const moveTarget = computed(() =>
  moveTargetOptions.value.find(
    (option) => option.value === moveTargetWorkspaceId.value,
  ),
);

const moveTargetTitle = computed(() => moveTarget.value?.label || "");

const moveNeedsApproval = computed(() => !!moveTarget.value?.needsApproval);

watch(moveModalOpen, (open) => {
  if (!open) moveTargetWorkspaceId.value = undefined;
});

const moveCollection = async () => {
  if (!moveTargetWorkspaceId.value) {
    return;
  }

  moveLoading.value = true;

  try {
    const response = await $fetch(
      `/api/collections/${collectionid}/move-request`,
      {
        body: { workspaceId: moveTargetWorkspaceId.value },
        method: "POST",
      },
    );

    moveModalOpen.value = false;

    if (response.status === "requested") {
      toast.add({
        title: "Move request sent",
        color: "success",
        description: `The owners and administrators of ${moveTargetTitle.value} will be asked to approve it`,
        icon: "i-lucide-circle-check",
      });

      await refreshPendingMove();

      return;
    }

    toast.add({
      title: "Collection moved",
      color: "success",
      description: `This collection now lives in ${moveTargetTitle.value}`,
      icon: "i-lucide-circle-check",
    });

    // The URL stays the same, so reload to pick up the new workspace
    window.location.reload();
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't move your collection",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    moveLoading.value = false;
  }
};

const cancelMoveRequest = async () => {
  cancelMoveLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/move-request`, {
      method: "DELETE",
    });

    toast.add({
      title: "Move request cancelled",
      color: "success",
      description: "The collection stays in this workspace",
      icon: "i-lucide-circle-check",
    });
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't cancel the move request",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    cancelMoveLoading.value = false;

    await refreshPendingMove();
  }
};

/**
 * Hide collection
 */
const hideModalOpen = ref(false);
const hideLoading = ref(false);

const hideCollection = async () => {
  hideLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}/hide`, {
      method: "PUT",
    });

    toast.add({
      title: "Collection hidden",
      color: "success",
      description:
        "You can bring it back from the workspace's hidden collections settings.",
      icon: "i-lucide-circle-check",
    });

    await navigateTo(`/workspaces/${collection.value?.workspaceId}`);
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't hide your collection",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    hideLoading.value = false;
  }
};

/**
 * Delete collection
 */
const deleteModalOpen = ref(false);
const deleteLoading = ref(false);
const deleteConfirmText = ref("");

const deleteConfirmed = computed(
  () =>
    !!collection.value?.title &&
    deleteConfirmText.value.trim() === collection.value.title,
);

watch(deleteModalOpen, (open) => {
  if (!open) deleteConfirmText.value = "";
});

const deleteCollection = async () => {
  deleteLoading.value = true;

  try {
    await $fetch(`/api/collections/${collectionid}`, {
      method: "DELETE",
    });

    toast.add({
      title: "Collection deleted",
      color: "success",
      description: "Your collection has been permanently deleted.",
      icon: "i-lucide-circle-check",
    });

    await navigateTo(`/workspaces/${collection.value?.workspaceId}`);
  } catch (err: unknown) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't delete your collection",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    deleteLoading.value = false;
  }
};
</script>

<template>
  <div class="flex flex-col gap-8">
    <UAlert
      v-if="!collectionPermissionGetLoading && !isAdmin"
      color="neutral"
      variant="subtle"
      icon="i-lucide-lock"
      title="View only"
      description="Only publishers can change these settings."
    />

    <!-- Summary -->
    <section
      class="flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex min-w-0 items-center gap-3">
        <UAvatar
          size="xl"
          class="shrink-0 rounded-[25%] bg-transparent"
          :src="
            withCacheBuster(collection?.imageUrl, collection?.updated) ||
            entityAvatarUrl(collection?.id)
          "
          alt="Collection thumbnail"
        />

        <div class="flex min-w-0 flex-col gap-1">
          <div class="flex items-center gap-2">
            <span class="truncate font-semibold">
              {{ state.title.trim() || "Untitled collection" }}
            </span>

            <UBadge
              :color="statusBadge.color"
              variant="subtle"
              size="sm"
              class="shrink-0"
            >
              {{ statusBadge.label }}
            </UBadge>
          </div>

          <div
            class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-(--ui-text-muted)"
          >
            <span v-if="typeMeta" class="flex items-center gap-1.5">
              <UIcon :name="typeMeta.icon" class="size-4" />
              {{ typeMeta.label }}
            </span>

            <span class="flex items-center gap-1.5">
              <UIcon name="i-lucide-file-stack" class="size-4" />
              {{ collection?.resources.length ?? 0 }}
              {{
                collection?.resources.length === 1 ? "resource" : "resources"
              }}
            </span>

            <span class="flex items-center gap-1.5 capitalize">
              <UIcon name="i-lucide-shield" class="size-4" />
              {{ collectionPermission || "-" }}
            </span>

            <span class="flex items-center gap-1.5">
              <UIcon name="i-lucide-clock" class="size-4" />
              Updated {{ $dayjs(collection?.updated).fromNow() }}
            </span>
          </div>
        </div>
      </div>

      <div class="flex shrink-0 flex-col gap-1.5 self-start sm:items-end">
        <UTooltip text="Collection ID">
          <UButton
            color="neutral"
            variant="soft"
            size="xs"
            icon="i-lucide-library"
            :trailing-icon="
              collectionIdCopied ? 'i-lucide-check' : 'i-lucide-copy'
            "
            class="font-mono"
            :aria-label="`${collectionIdCopied ? 'Copied' : 'Copy'} collection ID ${collectionid}`"
            @click="copyCollectionId(collectionid)"
          >
            {{ collectionid }}
          </UButton>
        </UTooltip>

        <UTooltip v-if="collection?.version" text="Draft version ID">
          <UButton
            color="neutral"
            variant="soft"
            size="xs"
            icon="i-lucide-git-commit-horizontal"
            :trailing-icon="
              versionIdCopied ? 'i-lucide-check' : 'i-lucide-copy'
            "
            class="font-mono"
            :aria-label="`${versionIdCopied ? 'Copied' : 'Copy'} version ID ${collection.version.id}`"
            @click="copyVersionId(String(collection.version.id))"
          >
            {{ collection.version.id }}
          </UButton>
        </UTooltip>
      </div>
    </section>

    <!-- Image -->
    <ImageUpload
      v-if="isAdmin"
      :url="`/api/collections/${collectionid}/image`"
      title="Collection image"
      description="Shown wherever the collection is listed. Changes to it show on the public page straight away, without publishing."
      square
      :image-url="collection?.imageUrl"
      :fallback="entityAvatarUrl(collection?.id)"
      :on-changed="imageChanged"
    />

    <CollectionAddress
      v-if="isAdmin && collection"
      :collectionid="collectionid"
      :published="hasPublishedVersion"
      :addresses="collection.addresses"
      @changed="refreshCollection()"
    />

    <!-- Details -->
    <UForm
      ref="detailsForm"
      :schema="schema"
      :state="state"
      :disabled="!isAdmin"
      class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
      @submit="updateCollectionDetails"
    >
      <div class="flex flex-col gap-1 px-6 pt-5">
        <h2 class="text-lg font-semibold">Collection details</h2>

        <p class="text-sm text-(--ui-text-muted)">
          These are shown on the public catalog page. The type and ORCID or ROR
          ID apply right away; everything else is saved to the draft and goes
          live with the next published version.
        </p>
      </div>

      <div class="flex flex-col gap-5 p-6">
        <UFormField label="Title" name="title" required>
          <UInput
            v-model="state.title"
            :maxlength="MAX_COLLECTION_TITLE_LENGTH"
            placeholder="e.g. Retinal imaging dataset"
            class="w-full"
            size="lg"
          />
        </UFormField>

        <UFormField
          label="Description"
          name="description"
          :hint="`${state.description.length}/${DESCRIPTION_MAX}`"
          help="A short summary of what this collection contains."
        >
          <UTextarea
            v-model="state.description"
            placeholder="What is this collection about?"
            :maxlength="DESCRIPTION_MAX"
            :rows="4"
            autoresize
            class="w-full"
            size="lg"
          />
        </UFormField>

        <UFormField
          label="Type"
          name="type"
          required
          :help="COLLECTION_TYPE_DESCRIPTIONS[state.type]"
        >
          <URadioGroup
            v-model="state.type"
            :items="collectionTypeOptions"
            variant="card"
            indicator="hidden"
            size="sm"
            :ui="{
              fieldset: 'grid grid-cols-2 gap-2 sm:grid-cols-4',
              item: 'justify-center px-2 py-2.5',
              icon: 'size-5 text-muted',
            }"
          />
        </UFormField>

        <USeparator />

        <div class="flex flex-col gap-1">
          <h3 class="font-medium">
            About this {{ selectedTypeLabel.toLowerCase() }}
          </h3>

          <p class="text-sm text-(--ui-text-muted)">
            Optional details for the public page and citation metadata. The
            fields shown depend on the collection type.
          </p>
        </div>

        <UFormField
          v-if="subjectField"
          :label="subjectField.label"
          name="subjectIdentifier"
          :help="subjectField.help"
        >
          <UInput
            v-model="state.subjectIdentifier"
            :placeholder="subjectField.placeholder"
            :icon="
              state.type === 'person'
                ? 'i-simple-icons-orcid'
                : 'i-lucide-building-2'
            "
            class="w-full font-mono"
            size="lg"
          />
        </UFormField>

        <UFormField
          :label="KEYWORDS_LABEL[state.type] || 'Keywords'"
          name="keywords"
          :hint="`${state.keywords.length}/${KEYWORDS_MAX}`"
          help="Press Enter after each one."
        >
          <UInputTags
            v-model="state.keywords"
            placeholder="e.g. retinal imaging"
            :max="KEYWORDS_MAX"
            :max-length="100"
            class="w-full"
            size="lg"
          />
        </UFormField>

        <UFormField
          :label="WEBSITE_LABEL[state.type] || 'Website'"
          name="websiteUrl"
        >
          <UInput
            v-model="state.websiteUrl"
            type="url"
            placeholder="https://"
            icon="i-lucide-globe"
            class="w-full"
            size="lg"
          />
        </UFormField>

        <div v-if="typeFields.dates" class="grid gap-5 sm:grid-cols-2">
          <UFormField
            label="Start date"
            name="startDate"
            help="Month and day are optional."
          >
            <DatePartialInput v-model="state.startDate" label="Start date" />
          </UFormField>

          <UFormField
            label="End date"
            name="endDate"
            help="Leave empty if the project is ongoing."
          >
            <DatePartialInput v-model="state.endDate" label="End date" />
          </UFormField>
        </div>

        <template v-if="typeFields.career">
          <CareerListInput
            v-model="state.positions"
            name="positions"
            title="Professional positions"
            description="Current and past roles. The public page lists the newest first."
            add-label="Add position"
            text-label="Position"
            placeholder="e.g. Associate Professor, University of Westhaven"
          />

          <CareerListInput
            v-model="state.education"
            name="education"
            title="Education"
            description="Degrees and training. The public page lists the newest first."
            add-label="Add education"
            text-label="Degree or training"
            placeholder="e.g. PhD in Neuroscience, University of Westhaven"
          />
        </template>

        <UFormField
          v-if="typeFields.license"
          label="License"
          name="license"
          help="The default license for this collection's contents."
        >
          <USelectMenu
            :model-value="state.license || null"
            :items="LICENSE_JSON"
            value-key="value"
            :search-input="{ placeholder: 'Search licenses' }"
            :clear="{ 'aria-label': 'Clear license' }"
            placeholder="No license given"
            class="w-full"
            size="lg"
            @update:model-value="(value) => (state.license = value ?? '')"
            @keydown.delete="state.license = ''"
          />
        </UFormField>

        <div v-if="typeFields.funding" class="flex flex-col gap-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex flex-col">
              <span class="text-sm font-medium">Funding</span>

              <span class="text-sm text-(--ui-text-muted)">
                Grants that supported this work.
              </span>
            </div>

            <UButton
              color="neutral"
              variant="soft"
              size="sm"
              icon="i-lucide-plus"
              @click="addFunding"
            >
              Add funder
            </UButton>
          </div>

          <div
            v-for="(funding, index) in state.fundingReferences"
            :key="index"
            class="flex flex-col gap-4 rounded-lg border border-(--ui-border) p-4"
          >
            <div class="grid gap-4 sm:grid-cols-2">
              <UFormField
                label="Funder ROR ID"
                :name="`fundingReferences.${index}.funderIdentifier`"
                class="sm:col-span-2"
              >
                <UInput
                  v-model="funding.funderIdentifier"
                  placeholder="e.g. 01cwqze88 or https://ror.org/01cwqze88"
                  icon="i-lucide-building-2"
                  :ui="{ base: 'pe-24', trailing: 'pe-1' }"
                  class="w-full font-mono"
                  @update:model-value="onFunderIdentifierInput(funding)"
                  @keydown.enter.prevent="lookupFunder(funding)"
                >
                  <template #trailing>
                    <UButton
                      color="neutral"
                      variant="soft"
                      size="xs"
                      icon="i-lucide-search"
                      class="font-sans whitespace-nowrap"
                      :loading="funderLookupState(funding).status === 'loading'"
                      :disabled="!funding.funderIdentifier"
                      @click="lookupFunder(funding)"
                    >
                      Look up
                    </UButton>
                  </template>
                </UInput>

                <template #help>
                  <span
                    v-if="funderLookupState(funding).status === 'loading'"
                    class="flex items-center gap-1.5 text-xs"
                  >
                    <UIcon
                      name="i-lucide-loader-circle"
                      class="size-3.5 animate-spin"
                    />
                    Looking up ROR record…
                  </span>

                  <span
                    v-else-if="funderLookupState(funding).status === 'found'"
                    class="flex items-start gap-1.5 text-xs text-(--ui-success)"
                  >
                    <UIcon
                      name="i-lucide-circle-check"
                      class="mt-px size-3.5 shrink-0"
                    />
                    {{ funderLookupState(funding).message }}
                  </span>

                  <span
                    v-else-if="funderLookupState(funding).status === 'error'"
                    class="flex items-start gap-1.5 text-xs text-(--ui-warning)"
                  >
                    <UIcon
                      name="i-lucide-triangle-alert"
                      class="mt-px size-3.5 shrink-0"
                    />
                    {{ funderLookupState(funding).message }}
                  </span>

                  <span v-else class="text-xs">
                    Enter the funder's ROR ID to fill in its name. Leave it
                    empty if the funder isn't in ROR.
                  </span>
                </template>
              </UFormField>

              <UFormField
                label="Funder name"
                :name="`fundingReferences.${index}.funderName`"
                required
                class="sm:col-span-2"
              >
                <UInput
                  v-model="funding.funderName"
                  placeholder="e.g. National Institutes of Health"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                label="Award number"
                :name="`fundingReferences.${index}.awardNumber`"
              >
                <UInput
                  v-model="funding.awardNumber"
                  placeholder="e.g. OT2OD032644"
                  class="w-full font-mono"
                />
              </UFormField>

              <UFormField
                label="Award title"
                :name="`fundingReferences.${index}.awardTitle`"
              >
                <UInput v-model="funding.awardTitle" class="w-full" />
              </UFormField>
            </div>

            <UButton
              color="error"
              variant="ghost"
              size="xs"
              icon="i-lucide-trash-2"
              class="self-end"
              @click="removeFunding(index)"
            >
              Remove
            </UButton>
          </div>
        </div>

        <UFormField name="autoChangelog">
          <USwitch
            v-model="state.autoChangelog"
            label="Always autogenerate the changelog"
            description="Each version's changelog is written from its changes, ready to review and publish. If you edit it, your text is used instead."
          />
        </UFormField>
      </div>

      <div
        class="flex items-center justify-between gap-3 border-t border-(--ui-border) bg-(--ui-bg-muted) px-6 py-3"
      >
        <span
          class="flex items-center gap-1.5 text-sm"
          :class="isDirty ? 'text-(--ui-warning)' : 'text-(--ui-text-dimmed)'"
        >
          <UIcon
            :name="isDirty ? 'i-lucide-circle-dot' : 'i-lucide-check'"
            class="size-4"
          />
          {{ isDirty ? "Unsaved changes" : "All changes saved" }}
        </span>

        <div class="flex items-center gap-2">
          <UButton
            v-if="isDirty"
            color="neutral"
            variant="ghost"
            :disabled="saveLoading"
            @click="resetForm"
          >
            Discard
          </UButton>

          <UButton
            type="submit"
            color="primary"
            icon="i-lucide-save"
            :loading="saveLoading"
            :disabled="!isAdmin || !isDirty"
          >
            Save changes
          </UButton>
        </div>
      </div>
    </UForm>

    <!-- Danger zone -->
    <section class="flex flex-col gap-3">
      <h2 class="text-lg font-semibold text-(--ui-error)">Danger zone</h2>

      <div
        class="divide-y divide-(--ui-error)/20 overflow-hidden rounded-xl border border-(--ui-error)/30 bg-(--ui-bg)"
      >
        <!-- Reset draft -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Reset draft</span>

            <p class="text-sm text-(--ui-text-muted)">
              <template v-if="!hasUnpublishedChanges">
                There is nothing to reset. The draft matches the last published
                version.
              </template>

              <template v-else-if="hasPublishedVersion">
                Discard every unpublished change and start again from the last
                published version.
              </template>

              <template v-else>
                Discard every resource, relation and change in this draft. The
                collection has never been published, so it will start empty.
              </template>
            </p>
          </div>

          <UModal
            v-model:open="resetModalOpen"
            title="Reset draft"
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="warning"
              variant="soft"
              icon="i-lucide-rotate-ccw"
              class="shrink-0"
              :disabled="!isAdmin || !hasUnpublishedChanges"
            >
              Reset draft
            </UButton>

            <template #body>
              <UAlert
                color="warning"
                variant="subtle"
                icon="i-lucide-triangle-alert"
                title="This action cannot be undone"
                :description="
                  hasPublishedVersion
                    ? 'All unpublished changes to resources, relations and details will be lost.'
                    : 'All resources, relations and details in this draft will be lost.'
                "
              />
            </template>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="resetModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="warning"
                icon="i-lucide-rotate-ccw"
                :loading="resetLoading"
                @click="resetDraftVersion"
              >
                Reset draft
              </UButton>
            </template>
          </UModal>
        </div>

        <!-- Move -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Move to another workspace</span>

            <p class="text-sm text-(--ui-text-muted)">
              <template v-if="!isWorkspaceOwner && !pendingMove?.moveRequest">
                Only the workspace owner can move collections.
              </template>

              <template v-else-if="pendingMove?.moveRequest">
                {{ pendingMove.moveRequest.requesterName }} asked to move this
                collection to
                <span class="font-medium">
                  {{ pendingMove.moveRequest.toWorkspace.title }}
                </span>
                on
                {{
                  $dayjs(pendingMove.moveRequest.created).format("MMM D, YYYY")
                }}.
                <template v-if="pendingMove.moveRequest.requesterIsOwner">
                  Waiting for its owners or administrators to approve.
                </template>

                <span v-else class="text-(--ui-warning)">
                  They no longer own this workspace, so it can't be accepted.
                  The workspace owner can cancel it and ask again.
                </span>
              </template>

              <template v-else-if="moveTargetOptions.length === 0">
                You aren't a member of any other workspace.
              </template>

              <template v-else>
                Moving into a workspace you don't manage needs approval from its
                owners or administrators. Anyone who isn't a member there will
                lose access.
              </template>
            </p>
          </div>

          <UButton
            v-if="pendingMove?.moveRequest"
            color="neutral"
            variant="outline"
            icon="i-lucide-x"
            class="shrink-0"
            :loading="cancelMoveLoading"
            :disabled="!isWorkspaceOwner"
            @click="cancelMoveRequest"
          >
            Cancel request
          </UButton>

          <UModal
            v-else
            v-model:open="moveModalOpen"
            title="Move collection"
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="warning"
              variant="soft"
              icon="i-lucide-folder-input"
              class="shrink-0"
              :disabled="!isWorkspaceOwner || moveTargetOptions.length === 0"
            >
              Move collection
            </UButton>

            <template #body>
              <div class="flex flex-col gap-4">
                <UFormField label="Destination workspace" name="workspace">
                  <USelect
                    v-model="moveTargetWorkspaceId"
                    :items="moveTargetOptions"
                    placeholder="Select a workspace"
                    class="w-full"
                  />
                </UFormField>

                <UAlert
                  v-if="moveTargetWorkspaceId && moveNeedsApproval"
                  color="info"
                  variant="subtle"
                  icon="i-lucide-info"
                  :title="`${moveTargetTitle} needs to approve this move`"
                  description="We'll notify its owners and administrators. The collection stays here until one of them accepts."
                />

                <UAlert
                  v-if="moveTargetWorkspaceId"
                  color="warning"
                  variant="subtle"
                  icon="i-lucide-triangle-alert"
                  :title="`People outside ${moveTargetTitle} will lose access`"
                  description="Links, DOIs and published versions stay the same."
                />
              </div>
            </template>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="moveModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="warning"
                :icon="
                  moveNeedsApproval ? 'i-lucide-send' : 'i-lucide-folder-input'
                "
                :loading="moveLoading"
                :disabled="!moveTargetWorkspaceId"
                @click="moveCollection"
              >
                {{ moveNeedsApproval ? "Send request" : "Move collection" }}
              </UButton>
            </template>
          </UModal>
        </div>

        <!-- Hide -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Hide this collection</span>

            <p class="text-sm text-(--ui-text-muted)">
              Remove it from your workspace list. Only you stop seeing it, and
              you can unhide it from the workspace settings at any time.
            </p>
          </div>

          <UModal
            v-model:open="hideModalOpen"
            title="Hide collection"
            description="It will disappear from your workspace list. Other members are not affected."
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="error"
              variant="soft"
              icon="i-lucide-eye-off"
              class="shrink-0"
            >
              Hide collection
            </UButton>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="hideModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="error"
                icon="i-lucide-eye-off"
                :loading="hideLoading"
                @click="hideCollection"
              >
                Hide collection
              </UButton>
            </template>
          </UModal>
        </div>

        <!-- Delete -->
        <div
          class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-col gap-1">
            <span class="font-medium">Delete this collection</span>

            <p class="text-sm text-(--ui-text-muted)">
              <template v-if="hasPublishedVersion">
                Published collections can't be deleted because their DOIs must
                keep resolving. Hide it instead.
              </template>

              <template v-else-if="!isWorkspaceOwner">
                Only the workspace owner can delete collections.
              </template>

              <template v-else>
                Permanently remove this collection and everything in it.
              </template>
            </p>
          </div>

          <UModal
            v-model:open="deleteModalOpen"
            title="Delete collection"
            :ui="{ footer: 'justify-end' }"
          >
            <UButton
              color="error"
              variant="soft"
              icon="i-lucide-trash-2"
              class="shrink-0"
              :disabled="hasPublishedVersion || !isWorkspaceOwner"
            >
              Delete collection
            </UButton>

            <template #body>
              <div class="flex flex-col gap-4">
                <UAlert
                  color="error"
                  variant="subtle"
                  icon="i-lucide-triangle-alert"
                  title="This action cannot be undone"
                  description="The collection, its resources and relations will be permanently deleted."
                />

                <UFormField
                  :label="`Type “${collection?.title}” to confirm`"
                  name="confirm"
                >
                  <UInput
                    v-model="deleteConfirmText"
                    :placeholder="collection?.title"
                    autocomplete="off"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </template>

            <template #footer>
              <UButton
                color="neutral"
                variant="ghost"
                @click="deleteModalOpen = false"
              >
                Cancel
              </UButton>

              <UButton
                color="error"
                icon="i-lucide-trash-2"
                :loading="deleteLoading"
                :disabled="!deleteConfirmed"
                @click="deleteCollection"
              >
                Delete collection
              </UButton>
            </template>
          </UModal>
        </div>
      </div>
    </section>
  </div>
</template>
