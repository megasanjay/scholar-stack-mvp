<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import type { FormErrorEvent, FormSubmitEvent, FormError } from "#ui/types";

definePageMeta({
  layout: "app-layout",
  middleware: ["auth"],
  skeleton: "columns",
});

useSeoMeta({ title: "Creators" });

const { collectionid } = useRoute().params as {
  collectionid: string;
};

const toast = useToast();

const loading = ref(false);
const showCreatorDrawer = ref(false);
const drawerAction = ref<"Add" | "Edit">("Add");

const showRemoveModal = ref(false);
const creatorToRemove = ref<CollectionCreator | null>(null);

const createForm = useTemplateRef("createForm");

const creators = ref<CollectionCreator[]>([]);

// What the server has, to go back to when saving a new order fails
const savedCreators = ref<CollectionCreator[]>([]);

type NameType = "Personal" | "Organizational";

const sampleCreator = (nameType: string) =>
  nameType === "Organizational" ? mockOrganizationCreator() : mockCreator();

/**
 * The sample values the add form was last prefilled with. While the form
 * still holds them, switching between a person and an organization swaps
 * in a matching sample instead of keeping a person's name on an organization.
 */
const lastSample = ref<ReturnType<typeof sampleCreator> | null>(null);

const selectedCreator = ref<CollectionCreator>({
  ...sampleCreator("Personal"),
  creatorIndex: 0,
});

const nameTypeOptions = [
  {
    description: "A writer, researcher or other individual",
    label: "Person",
    value: "Personal",
  },
  {
    description: "A lab, institution or consortium",
    label: "Organization",
    value: "Organizational",
  },
];

interface IdentifierMeta {
  icon: string;
  iconClass: string;
  label: string;
  pattern: RegExp;
  placeholder: string;
  url: (identifier: string) => string;
}

const IDENTIFIERS: Record<string, IdentifierMeta> = {
  // Only shown for creators saved before ROR became the only organization ID
  ISNI: {
    icon: "academicons:isni",
    iconClass: "text-[#9d1f20]",
    label: "ISNI",
    pattern: /^\d{4} ?\d{4} ?\d{4} ?\d{3}[\dX]$/i,
    placeholder: "0000 0001 2103 4996",
    url: (identifier) =>
      `https://isni.org/isni/${identifier.replace(/ /g, "")}`,
  },
  ORCID: {
    icon: "simple-icons:orcid",
    iconClass: "text-[#a6ce39]",
    label: "ORCID",
    pattern: /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i,
    placeholder: "0000-0002-1825-0097",
    url: (identifier) => `https://orcid.org/${identifier}`,
  },
  ROR: {
    icon: "academicons:ror-square",
    iconClass: "text-[#53baa1]",
    label: "ROR",
    pattern: /^0[a-z0-9]{6}\d{2}$/i,
    placeholder: "05dxps055",
    url: (identifier) => `https://ror.org/${identifier}`,
  },
};

const identifierMeta = (type?: string | null) =>
  type ? IDENTIFIERS[type] : undefined;

const identifierUrl = (creator: CollectionCreator) =>
  identifierMeta(creator.identifierType)?.url(creator.identifier);

/** Strip a pasted URL down to the bare identifier, e.g. https://orcid.org/0000-... */
const cleanIdentifier = (identifier: string) =>
  identifier
    .trim()
    .replace(/^https?:\/\/(www\.)?(orcid\.org|ror\.org|isni\.org\/isni)\//i, "")
    .replace(/\/$/, "");

/** People are identified by ORCID, organizations by ROR ID */
const identifierTypeFor = (nameType: string) =>
  nameType === "Organizational" ? "ROR" : "ORCID";

const formIdentifier = computed(
  () => IDENTIFIERS[identifierTypeFor(selectedCreator.value.nameType)]!,
);

const validateForm = (): FormError[] => {
  const errors: FormError[] = [];
  const creator = selectedCreator.value;

  if (!creator.nameType) errors.push({ name: "nameType", message: "Required" });

  if (!creator.givenName?.trim())
    errors.push({ name: "givenName", message: "Required" });

  const meta = formIdentifier.value;
  const identifier = cleanIdentifier(creator.identifier || "");

  if (
    identifier &&
    !normalizeNameIdentifier(
      creator.nameType === "Organizational" ? "ror" : "orcid",
      identifier,
    )
  ) {
    errors.push({
      name: "identifier",
      message: meta.pattern.test(identifier)
        ? `This ${meta.label} has a typo: its check digits don't match`
        : `This doesn't look like a valid ${meta.label}, e.g. ${meta.placeholder}`,
    });
  }

  const affiliationRor = creator.affiliationIdentifier?.trim();

  if (affiliationRor && !normalizeNameIdentifier("ror", affiliationRor)) {
    errors.push({
      name: "affiliationIdentifier",
      message: `Enter a valid ROR ID, like ${IDENTIFIERS.ROR!.placeholder}. Check it for typos`,
    });
  }

  if (affiliationRor && !creator.affiliation.trim()) {
    errors.push({
      name: "affiliation",
      message: "Enter the name of the affiliation, or remove its ROR ID",
    });
  }

  return errors;
};

const displayName = (creator: CollectionCreator) =>
  creator.nameType === "Personal" && creator.familyName
    ? `${creator.givenName} ${creator.familyName}`
    : creator.givenName;

/** How the creator appears in the citation, e.g. "Freecss, G." */
const citationName = (creator: CollectionCreator) => {
  if (creator.nameType !== "Personal" || !creator.familyName) {
    return creator.givenName;
  }

  const initials = creator.givenName
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}.`)
    .join(" ");

  return `${creator.familyName}, ${initials}`;
};

const normalizeCreators = (data: CollectionCreators = []) => {
  return data.map((creator: CollectionCreator, index: number) => {
    return {
      affiliation: creator.affiliation || "",
      affiliationIdentifier: creator.affiliationIdentifier || "",
      creatorIndex: index,
      creatorName: creator.creatorName || "",
      familyName: creator.familyName || "",
      givenName: creator.givenName,
      identifier: creator.identifier || "",
      identifierType: creator.identifierType || "",
      nameType: creator.nameType,
    };
  });
};

const { data, error } = await useFetch(
  `/api/collections/${collectionid}/creators`,
  {},
);

if (error.value) {
  console.log(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load the creators for this collection",
    icon: "i-lucide-circle-alert",
  });

  navigateTo(`/collections/${collectionid}`);
}

if (data.value) {
  creators.value = normalizeCreators(data.value);
  savedCreators.value = normalizeCreators(data.value);
}

// The rest of the citation preview. The page works without either of these
const { data: collection } = await useFetch<CollectionGETAPIResponse>(
  `/api/collections/${collectionid}`,
);

const { data: release } = await useFetch<{ nextVersion: string }>(
  `/api/collections/${collectionid}/validate`,
  { lazy: true, server: false },
);

const { collectionPermissionAbility, collectionPermissionGetLoading } =
  await useCollectionPermission(collectionid);

const canEdit = computed(
  () =>
    !collectionPermissionGetLoading.value &&
    collectionPermissionAbility.value.includes("edit"),
);

const creatorCounts = computed(() => ({
  identified: creators.value.filter((c) => c.identifier).length,
  organizations: creators.value.filter((c) => c.nameType === "Organizational")
    .length,
  people: creators.value.filter((c) => c.nameType === "Personal").length,
}));

const citationPreview = computed(() => {
  const names = creators.value.map(citationName);

  if (names.length <= 2) return names.join(" & ");

  return `${names.slice(0, -1).join(", ")}, & ${names.at(-1)}`;
});

// The draft would be published this year, under the next version name
const citationYear = new Date().getFullYear();

const citationTitle = computed(
  () => collection.value?.title || "Untitled collection",
);

/** What follows the title. The version is left out until it has loaded */
const citationSuffix = computed(() => {
  const nextVersion = release.value?.nextVersion;

  return `${nextVersion ? `(Version ${nextVersion}) ` : ""}[Collection]. ${APP_NAME}.`;
});

type LookupStatus = "idle" | "loading" | "found" | "error";

const lookup = reactive({
  /** Current affiliations from the ORCID record, to pick from */
  affiliations: [] as { affiliation: string; identifier: string }[],
  message: "",
  status: "idle" as LookupStatus,
});

let lookupRequest = 0;
let lookupTimer: ReturnType<typeof setTimeout> | undefined;

/** Lookup of a ROR ID typed for the affiliation */
const affiliationLookup = reactive({
  message: "",
  status: "idle" as LookupStatus,
});

// A ROR ID that was filled in goes with the name it came with, so it's removed
// when the name is edited. One the user typed is theirs to change
const affiliationRorTyped = ref(false);

let affiliationRequest = 0;
let affiliationTimer: ReturnType<typeof setTimeout> | undefined;

const resetAffiliationLookup = () => {
  affiliationRequest += 1;
  clearTimeout(affiliationTimer);
  affiliationLookup.message = "";
  affiliationLookup.status = "idle";
};

const resetLookup = () => {
  resetAffiliationLookup();
  lookupRequest += 1;
  clearTimeout(lookupTimer);
  lookup.affiliations = [];
  lookup.message = "";
  lookup.status = "idle";
};

/** Set the affiliation together with its ROR ID, "" when it isn't known */
const setAffiliation = (name: string, ror: string) => {
  resetAffiliationLookup();
  affiliationRorTyped.value = false;
  selectedCreator.value.affiliation = name;
  selectedCreator.value.affiliationIdentifier = ror;
};

const onAffiliationInput = () => {
  if (!affiliationRorTyped.value) {
    selectedCreator.value.affiliationIdentifier = "";
  }
};

/** Say which organization a typed ROR ID is, and fill in its name if empty */
const lookupAffiliation = async (ror: string) => {
  const request = ++affiliationRequest;

  affiliationLookup.status = "loading";

  try {
    const { name } = await $fetch<RorOrganization>(`/api/utils/ror/${ror}`);

    if (request !== affiliationRequest) return;

    selectedCreator.value.affiliationIdentifier = ror;

    // A longer name, such as one with a department, is kept
    if (!selectedCreator.value.affiliation.trim()) {
      selectedCreator.value.affiliation = name;
    }

    affiliationLookup.status = "found";
    affiliationLookup.message = `This is the ROR ID of ${name}`;
  } catch (error) {
    if (request !== affiliationRequest) return;

    affiliationLookup.status = "error";
    affiliationLookup.message =
      (error as { statusCode?: number }).statusCode === 404
        ? "No ROR record was found for this ID. Check it for typos."
        : "We couldn't reach ROR to check this ID. You can still save it.";
  }
};

const onAffiliationRorInput = () => {
  resetAffiliationLookup();

  const value = selectedCreator.value.affiliationIdentifier ?? "";
  const ror = normalizeNameIdentifier("ror", value);

  affiliationRorTyped.value = !!value.trim();

  if (ror) affiliationTimer = setTimeout(() => lookupAffiliation(ror), 400);
};

/** Fetch the ORCID or ROR record and fill in the rest of the form */
const lookupIdentifier = async () => {
  clearTimeout(lookupTimer);

  const meta = formIdentifier.value;
  const identifier = cleanIdentifier(selectedCreator.value.identifier || "");

  if (!meta.pattern.test(identifier)) {
    lookup.status = "error";
    lookup.message = `Enter a ${meta.label} like ${meta.placeholder}`;

    return;
  }

  const request = ++lookupRequest;
  const isPersonal = selectedCreator.value.nameType === "Personal";

  lookup.status = "loading";
  lookup.message = "";
  lookup.affiliations = [];

  try {
    if (isPersonal) {
      const profile = await $fetch<OrcidProfile>(
        `/api/utils/orcid/${identifier.toUpperCase()}`,
      );

      if (request !== lookupRequest) return;

      selectedCreator.value.givenName =
        profile.givenName || selectedCreator.value.givenName;
      selectedCreator.value.familyName =
        profile.familyName || selectedCreator.value.familyName;
      setAffiliation(
        profile.affiliations[0]?.affiliation ?? "",
        profile.affiliations[0]?.identifier ?? "",
      );

      lookup.affiliations = profile.affiliations;
      lookup.message = `Filled in from ORCID: ${[profile.givenName, profile.familyName].filter(Boolean).join(" ")}`;
    } else {
      const organization = await $fetch<RorOrganization>(
        `/api/utils/ror/${identifier.toLowerCase()}`,
      );

      if (request !== lookupRequest) return;

      selectedCreator.value.givenName = organization.name;
      setAffiliation(organization.parent, organization.parentIdentifier);

      const place = [organization.city, organization.country]
        .filter(Boolean)
        .join(", ");

      lookup.message = `Filled in from ROR: ${organization.name}${place ? ` (${place})` : ""}`;
    }

    selectedCreator.value.identifier = isPersonal
      ? identifier.toUpperCase()
      : identifier.toLowerCase();

    // The form now holds real data, so switching type should not swap in a sample
    lastSample.value = null;
    lookup.status = "found";
  } catch (error) {
    if (request !== lookupRequest) return;

    const statusCode = (error as { statusCode?: number }).statusCode;

    lookup.status = "error";
    lookup.message =
      statusCode === 404
        ? `No ${meta.label} record was found for this ID. Check it, or fill in the details yourself.`
        : `We couldn't reach ${meta.label} right now. You can still fill in the details yourself.`;
  }
};

/** Look up automatically once a complete ID is typed or pasted */
const onIdentifierInput = () => {
  resetLookup();

  const identifier = cleanIdentifier(selectedCreator.value.identifier || "");

  if (formIdentifier.value.pattern.test(identifier)) {
    lookupTimer = setTimeout(lookupIdentifier, 400);
  }
};

const fillFormWithSample = (nameType: string) => {
  const sample = sampleCreator(nameType);

  lastSample.value = sample;
  affiliationRorTyped.value = false;
  resetLookup();

  selectedCreator.value = {
    ...sample,
    creatorIndex: creators.value.length,
  };
};

const formStillHoldsSample = () => {
  const sample = lastSample.value;
  const current = selectedCreator.value;

  return (
    !!sample &&
    current.givenName === sample.givenName &&
    current.familyName === sample.familyName &&
    current.affiliation === sample.affiliation &&
    !current.affiliationIdentifier &&
    current.identifier === sample.identifier
  );
};

/** Called when the user switches between a person and an organization */
const onNameTypeChange = (value: unknown) => {
  const nameType = String(value);

  if (nameType === selectedCreator.value.nameType) return;

  if (drawerAction.value === "Add" && formStillHoldsSample()) {
    fillFormWithSample(nameType);

    return;
  }

  // An ORCID can't identify an organization, and a ROR can't identify a person
  resetLookup();

  if (selectedCreator.value.identifierType !== identifierTypeFor(nameType)) {
    selectedCreator.value.identifier = "";
  }

  selectedCreator.value.nameType = nameType;
  selectedCreator.value.identifierType = identifierTypeFor(nameType);
};

const openAddCreatorDrawer = (nameType: NameType = "Personal") => {
  drawerAction.value = "Add";
  fillFormWithSample(nameType);
  showCreatorDrawer.value = true;
};

const openEditCreatorDrawer = (index: number) => {
  const creator = creators.value.find((c) => c.creatorIndex === index);

  if (creator) {
    drawerAction.value = "Edit";
    lastSample.value = null;
    affiliationRorTyped.value = false;
    resetLookup();
    selectedCreator.value = { ...creator };
    showCreatorDrawer.value = true;
  } else {
    toast.add({
      title: "Something went wrong",
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  }
};

const confirmRemoveCreator = (creator: CollectionCreator) => {
  creatorToRemove.value = creator;
  showRemoveModal.value = true;
};

const removeCreator = async () => {
  if (!creatorToRemove.value || loading.value) return;

  const index = creatorToRemove.value.creatorIndex;

  const saved = await saveCreators(
    creators.value.filter((creator) => creator.creatorIndex !== index),
    "Creator removed",
  );

  // Keep the dialog open, so they can try again
  if (!saved) return;

  showRemoveModal.value = false;
  creatorToRemove.value = null;
};

// Dragging needs a pointer, so the same handle also moves with the arrow
// keys and opens a menu. Moves show at once and are saved after a pause, so
// pressing an arrow key several times in a row doesn't lose any of them.
const ORDER_SAVE_DELAY = 700;

const orderSaveTimer = ref<ReturnType<typeof setTimeout>>();

// Counts order changes, so a save that finishes late can't undo newer ones
const orderChanges = ref(0);

// Screen readers hear this after each move
const reorderAnnouncement = ref("");

// Where focus goes after a move, also when the menu closes
const handleToFocus = ref<string | null>(null);

const saveOrder = async () => {
  clearTimeout(orderSaveTimer.value);
  orderSaveTimer.value = undefined;

  // Wait for a running save to finish. Also wait while a creator is being
  // edited or removed: saving renumbers the list they were picked from
  if (loading.value || showCreatorDrawer.value || showRemoveModal.value) {
    scheduleOrderSave();

    return;
  }

  const startedAt = orderChanges.value;
  const saved = await saveCreators(creators.value);

  // Moves made while saving are sent by the next save, so keep those
  if (!saved && orderChanges.value === startedAt) {
    creators.value = normalizeCreators(savedCreators.value);
  }
};

const scheduleOrderSave = () => {
  clearTimeout(orderSaveTimer.value);
  orderSaveTimer.value = setTimeout(saveOrder, ORDER_SAVE_DELAY);
};

// Leaving the page shouldn't drop a move that hasn't been saved yet
onBeforeUnmount(() => {
  if (!orderSaveTimer.value) return;

  // An open form would hold the save back
  showCreatorDrawer.value = false;
  showRemoveModal.value = false;
  saveOrder();
});

const announceMove = async (index: number) => {
  const creator = creators.value[index];

  if (!creator) return;

  // Clear first, so the same text is read again
  reorderAnnouncement.value = "";
  await nextTick();
  reorderAnnouncement.value = `${displayName(creator)} moved to position ${index + 1} of ${creators.value.length}`;
};

const focusHandle = async (index: number) => {
  handleToFocus.value = `creator-${index}-handle`;

  // The list re-renders, so follow the creator to its new place
  await nextTick();

  document.getElementById(handleToFocus.value)?.focus();
};

const moveCreator = (from: number, to: number) => {
  const reordered = [...creators.value];
  const [moved] = reordered.splice(from, 1);

  if (!moved || from === to || to < 0 || to > reordered.length) return;

  reordered.splice(to, 0, moved);
  creators.value = reordered;
  orderChanges.value++;

  announceMove(to);
  focusHandle(to);
  scheduleOrderSave();
};

const onDragEnd = (event: { oldIndex?: number; newIndex?: number }) => {
  if (event.newIndex === undefined || event.oldIndex === event.newIndex) {
    return;
  }

  orderChanges.value++;

  announceMove(event.newIndex);
  scheduleOrderSave();
};

// The menu puts focus back on the handle that opened it, which after a move
// belongs to someone else
const onMenuCloseAutoFocus = (event: Event) => {
  if (!handleToFocus.value) return;

  event.preventDefault();
  document.getElementById(handleToFocus.value)?.focus();
  handleToFocus.value = null;
};

// The trigger would open the menu on ArrowDown, so take the arrow keys first
const onHandleKeydown = (event: KeyboardEvent, index: number) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];

  if (!step) return;

  event.preventDefault();
  event.stopPropagation();

  const to = index + step;

  if (to >= 0 && to < creators.value.length) moveCreator(index, to);
};

const reorderItems = (index: number): DropdownMenuItem[][] => {
  const last = creators.value.length - 1;

  return [
    [
      {
        disabled: index === 0,
        icon: "i-lucide-arrow-up-to-line",
        label: "Move to top",
        onSelect: () => moveCreator(index, 0),
      },
      {
        disabled: index === 0,
        icon: "i-lucide-arrow-up",
        label: "Move up",
        onSelect: () => moveCreator(index, index - 1),
      },
      {
        disabled: index === last,
        icon: "i-lucide-arrow-down",
        label: "Move down",
        onSelect: () => moveCreator(index, index + 1),
      },
      {
        disabled: index === last,
        icon: "i-lucide-arrow-down-to-line",
        label: "Move to bottom",
        onSelect: () => moveCreator(index, last),
      },
    ],
  ];
};

/**
 * Save a list of creators, and show it once the server has accepted it.
 *
 * @param list - The whole list, with the change applied
 * @param successMessage - Toast to show once saved. Reorders leave it out:
 * they are announced as they happen
 * @returns Whether it was saved
 */
const saveCreators = async (
  list: CollectionCreator[],
  successMessage?: string,
) => {
  const startedAt = orderChanges.value;

  const data = list.map((creator, index) => {
    return {
      ...creator,
      creatorIndex: index,
      identifierType: creator.identifierType || "",
    };
  });

  loading.value = true;

  return $fetch(`/api/collections/${collectionid}/creators`, {
    body: JSON.stringify(data),
    method: "PUT",
  })
    .then(() => {
      if (successMessage) {
        toast.add({
          title: successMessage,
          color: "success",
          icon: "i-lucide-circle-check",
        });
      }

      savedCreators.value = normalizeCreators(data);

      // Moves made while saving are newer than what was sent; the next save
      // sends them
      if (orderChanges.value === startedAt) {
        creators.value = normalizeCreators(data);
      }

      return true;
    })
    .catch((error) => {
      console.error(error);

      toast.add({
        title: "Something went wrong",
        color: "error",
        // Names the creator when one has an invalid ID
        description: error.data?.message,
        icon: "i-lucide-circle-alert",
      });

      return false;
    })
    .finally(() => {
      loading.value = false;
    });
};

async function onSubmit(_event: FormSubmitEvent<CollectionCreator>) {
  // Pressing Enter submits the form even while the button is loading
  if (loading.value) return;

  const isPersonal = selectedCreator.value.nameType === "Personal";
  const identifier = cleanIdentifier(selectedCreator.value.identifier || "");

  const creator: CollectionCreator = {
    affiliation: selectedCreator.value.affiliation.trim(),
    affiliationIdentifier:
      normalizeNameIdentifier(
        "ror",
        selectedCreator.value.affiliationIdentifier ?? "",
      ) ?? "",
    creatorIndex: selectedCreator.value.creatorIndex,
    creatorName: selectedCreator.value.creatorName,
    familyName: isPersonal ? selectedCreator.value.familyName.trim() : "",
    givenName: selectedCreator.value.givenName.trim(),
    identifier,
    identifierType: identifier
      ? identifierTypeFor(selectedCreator.value.nameType)
      : "",
    nameType: selectedCreator.value.nameType,
  };

  const saved =
    drawerAction.value === "Edit"
      ? await saveCreators(
          creators.value.map((c) =>
            c.creatorIndex === creator.creatorIndex ? creator : c,
          ),
          "Creator updated",
        )
      : await saveCreators([...creators.value, creator], "Creator added");

  // If it failed, the form stays open with what they typed
  if (saved) showCreatorDrawer.value = false;
}

function onError(event: FormErrorEvent) {
  if (event?.errors?.[0]?.id) {
    const element = document.getElementById(event.errors[0].id);

    element?.focus();
    element?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
  }
}
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Creators"
        description="The people and organizations credited for this collection. They are listed in this order on the public catalog page and in its citation."
      >
        <template #links>
          <UButton
            color="primary"
            size="lg"
            :disabled="loading || !canEdit"
            icon="i-lucide-user-plus"
            @click="openAddCreatorDrawer()"
          >
            Add creator
          </UButton>
        </template>
      </UPageHeader>

      <UPageBody>
        <UAlert
          v-if="!collectionPermissionGetLoading && !canEdit"
          color="neutral"
          variant="subtle"
          icon="i-lucide-lock"
          title="View only"
          description="You need editor access to this collection to change its creators."
          class="mb-6"
        />

        <UEmpty
          v-if="creators.length === 0"
          icon="i-lucide-users"
          title="No creators yet"
          description="Add the people, teams or institutions who should be credited when this collection is cited."
          variant="naked"
          class="rounded-xl border border-dashed border-(--ui-border) py-12"
          :actions="
            canEdit
              ? [
                  {
                    icon: 'i-lucide-user-plus',
                    label: 'Add a person',
                    onClick: () => openAddCreatorDrawer('Personal'),
                  },
                  {
                    icon: 'i-lucide-building-2',
                    label: 'Add an organization',
                    color: 'neutral',
                    variant: 'outline',
                    onClick: () => openAddCreatorDrawer('Organizational'),
                  },
                ]
              : []
          "
        />

        <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <!-- Creator list -->
          <UCard class="lg:col-span-2" :ui="{ body: 'p-0 sm:p-0' }">
            <template #header>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <h2 class="font-semibold">Creator list</h2>

                  <UBadge
                    color="neutral"
                    variant="subtle"
                    size="sm"
                    class="tabular-nums"
                  >
                    {{ creators.length }}
                  </UBadge>
                </div>

                <span
                  v-if="canEdit && creators.length > 1"
                  id="creator-reorder-hint"
                  class="flex items-center gap-1 text-xs text-(--ui-text-dimmed)"
                >
                  <UIcon name="i-lucide-grip-vertical" class="size-3.5" />
                  Drag the handle, use the arrow keys on it, or click it for
                  options
                </span>

                <span role="status" aria-live="polite" class="sr-only">
                  {{ reorderAnnouncement }}
                </span>
              </div>
            </template>

            <ClientOnly>
              <VueDraggable
                v-model="creators"
                tag="ul"
                item-key="creatorIndex"
                :animation="200"
                :disabled="loading || !canEdit"
                handle=".handle"
                ghost-class="opacity-40"
                class="divide-y divide-(--ui-border)"
                @end="onDragEnd"
              >
                <template #item="{ element, index }">
                  <li
                    class="group flex items-center gap-3 bg-(--ui-bg) px-3 py-3 transition-colors hover:bg-(--ui-bg-elevated)/50 sm:px-4"
                  >
                    <div
                      v-if="canEdit && creators.length > 1"
                      class="shrink-0"
                      @keydown.capture="onHandleKeydown($event, index)"
                    >
                      <UDropdownMenu
                        :items="reorderItems(index)"
                        :content="{
                          align: 'start',
                          side: 'bottom',
                          onCloseAutoFocus: onMenuCloseAutoFocus,
                        }"
                        @update:open="
                          (open: boolean) => open && (handleToFocus = null)
                        "
                      >
                        <UButton
                          :id="`creator-${index}-handle`"
                          color="neutral"
                          variant="ghost"
                          size="sm"
                          icon="i-lucide-grip-vertical"
                          aria-describedby="creator-reorder-hint"
                          aria-keyshortcuts="ArrowUp ArrowDown"
                          :aria-label="`Move ${displayName(element)}, position ${index + 1} of ${creators.length}`"
                          :aria-busy="loading"
                          :class="[
                            'size-11 justify-center',
                            loading
                              ? 'cursor-wait motion-safe:animate-pulse'
                              : 'handle cursor-grab active:cursor-grabbing',
                          ]"
                        />
                      </UDropdownMenu>
                    </div>

                    <span
                      class="w-5 shrink-0 text-center text-xs font-medium text-(--ui-text-dimmed) tabular-nums"
                    >
                      {{ index + 1 }}
                    </span>

                    <UAvatar
                      v-if="element.nameType === 'Personal'"
                      :alt="displayName(element)"
                      size="md"
                      class="shrink-0"
                    />

                    <!-- Square, where people are round, so it reads at a glance -->
                    <UTooltip v-else text="Organization">
                      <UAvatar
                        icon="i-lucide-building-2"
                        size="md"
                        class="shrink-0 rounded-md"
                        aria-hidden="true"
                      />
                    </UTooltip>

                    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div class="flex min-w-0 items-center gap-2">
                        <span class="truncate text-sm font-medium">
                          {{ displayName(element) }}
                        </span>

                        <span
                          v-if="element.nameType === 'Organizational'"
                          class="sr-only"
                        >
                          (organization)
                        </span>
                      </div>

                      <span
                        class="flex min-w-0 items-center gap-1 text-xs text-(--ui-text-muted)"
                      >
                        <template v-if="element.affiliation">
                          <UIcon
                            name="i-lucide-landmark"
                            class="size-3 shrink-0"
                          />

                          <span class="truncate">
                            {{ element.affiliation }}
                          </span>
                        </template>

                        <span v-else class="text-(--ui-text-dimmed) italic">
                          No affiliation
                        </span>
                      </span>
                    </div>

                    <UTooltip
                      v-if="identifierMeta(element.identifierType)"
                      :text="`View on ${identifierMeta(element.identifierType)?.label}`"
                    >
                      <ULink
                        :to="identifierUrl(element)"
                        target="_blank"
                        class="hidden shrink-0 items-center gap-1.5 rounded-md border border-(--ui-border) px-2 py-1 font-mono text-xs text-(--ui-text-muted) transition-colors hover:border-(--ui-border-accented) hover:text-(--ui-text) sm:flex"
                      >
                        <UIcon
                          :name="identifierMeta(element.identifierType)!.icon"
                          class="size-3.5"
                          :class="
                            identifierMeta(element.identifierType)!.iconClass
                          "
                        />
                        {{ element.identifier }}
                      </ULink>
                    </UTooltip>

                    <div
                      v-if="canEdit"
                      class="flex shrink-0 items-center gap-1"
                    >
                      <UTooltip text="Edit">
                        <UButton
                          color="neutral"
                          variant="ghost"
                          size="sm"
                          icon="i-lucide-pencil"
                          :aria-label="`Edit ${displayName(element)}`"
                          :disabled="loading"
                          @click="openEditCreatorDrawer(element.creatorIndex)"
                        />
                      </UTooltip>

                      <UTooltip text="Remove">
                        <UButton
                          color="error"
                          variant="ghost"
                          size="sm"
                          icon="i-lucide-trash-2"
                          :aria-label="`Remove ${displayName(element)}`"
                          :disabled="loading"
                          @click="confirmRemoveCreator(element)"
                        />
                      </UTooltip>
                    </div>
                  </li>
                </template>
              </VueDraggable>
            </ClientOnly>
          </UCard>

          <!-- Sidebar -->
          <div class="flex flex-col gap-6">
            <UCard>
              <template #header>
                <h2 class="font-semibold">Citation preview</h2>
              </template>

              <p class="text-sm leading-relaxed wrap-break-word">
                <span class="font-medium">{{ citationPreview }}</span>

                <span class="text-(--ui-text-muted)">
                  ({{ citationYear }}). <em>{{ citationTitle }}</em>
                  {{ citationSuffix }}
                </span>
              </p>
            </UCard>

            <UCard>
              <template #header>
                <h2 class="font-semibold">Summary</h2>
              </template>

              <dl class="grid grid-cols-2 gap-2 text-center">
                <div class="rounded-lg bg-(--ui-bg-elevated)/60 p-3">
                  <dt class="text-xs text-(--ui-text-muted)">People</dt>

                  <dd class="text-xl font-semibold tabular-nums">
                    {{ creatorCounts.people }}
                  </dd>
                </div>

                <div class="rounded-lg bg-(--ui-bg-elevated)/60 p-3">
                  <dt class="text-xs text-(--ui-text-muted)">Organizations</dt>

                  <dd class="text-xl font-semibold tabular-nums">
                    {{ creatorCounts.organizations }}
                  </dd>
                </div>
              </dl>

              <div v-if="creators.length" class="mt-4 flex flex-col gap-2">
                <p class="text-sm">
                  <span class="font-semibold tabular-nums">
                    {{ creatorCounts.identified }} of {{ creators.length }}
                  </span>
                  have an ORCID or ROR ID
                </p>

                <UProgress
                  :model-value="creatorCounts.identified"
                  :max="creators.length"
                  size="sm"
                  :color="
                    creatorCounts.identified === creators.length
                      ? 'success'
                      : 'primary'
                  "
                  aria-hidden="true"
                />

                <p
                  v-if="creatorCounts.identified < creators.length"
                  class="flex items-start gap-1.5 text-xs text-(--ui-text-muted)"
                >
                  <UIcon
                    name="i-lucide-info"
                    class="mt-0.5 size-3.5 shrink-0"
                  />
                  An ORCID iD for each person and a ROR ID for each organization
                  links them to their other work and tells apart people with the
                  same name.
                </p>
              </div>
            </UCard>
          </div>
        </div>
      </UPageBody>
    </UPage>

    <!-- Add / edit drawer -->
    <USlideover
      v-model:open="showCreatorDrawer"
      :title="drawerAction === 'Add' ? 'Add a creator' : 'Edit creator'"
      :description="
        drawerAction === 'Add'
          ? 'Credit a person or an organization for this collection.'
          : 'Update how this creator is credited.'
      "
      :dismissible="!loading"
    >
      <template #body>
        <UForm
          ref="createForm"
          :validate="validateForm"
          :state="selectedCreator"
          class="flex flex-col gap-5"
          @submit="onSubmit"
          @error="onError"
        >
          <UFormField label="Creator type" name="nameType">
            <URadioGroup
              :model-value="selectedCreator.nameType"
              variant="card"
              orientation="horizontal"
              :items="nameTypeOptions"
              :ui="{ item: 'flex-1' }"
              @update:model-value="onNameTypeChange"
            />
          </UFormField>

          <!-- Identifier: looked up first so it can fill in everything else -->
          <div
            class="flex flex-col gap-3 rounded-lg border border-(--ui-border) bg-(--ui-bg-elevated)/40 p-4"
          >
            <UFormField
              :label="
                selectedCreator.nameType === 'Personal' ? 'ORCID' : 'ROR ID'
              "
              name="identifier"
              hint="Optional"
              :description="
                selectedCreator.nameType === 'Personal'
                  ? 'Enter an ORCID to fill in the name and affiliation.'
                  : 'Enter a ROR ID to fill in the name and parent institution.'
              "
            >
              <UInput
                v-model="selectedCreator.identifier"
                :placeholder="formIdentifier.placeholder"
                :icon="formIdentifier.icon"
                :ui="{
                  leadingIcon: formIdentifier.iconClass,
                  base: 'pe-24',
                  trailing: 'pe-1',
                }"
                class="w-full font-mono"
                @update:model-value="onIdentifierInput"
                @keydown.enter.prevent="lookupIdentifier"
              >
                <template #trailing>
                  <UButton
                    color="neutral"
                    variant="soft"
                    size="xs"
                    icon="i-lucide-search"
                    class="font-sans whitespace-nowrap"
                    :loading="lookup.status === 'loading'"
                    :disabled="!selectedCreator.identifier"
                    @click="lookupIdentifier"
                  >
                    Look up
                  </UButton>
                </template>
              </UInput>
            </UFormField>

            <p
              v-if="lookup.status === 'loading'"
              class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)"
            >
              <UIcon
                name="i-lucide-loader-circle"
                class="size-3.5 animate-spin"
              />
              Looking up {{ formIdentifier.label }} record…
            </p>

            <p
              v-else-if="lookup.status === 'found'"
              class="flex items-start gap-1.5 text-xs text-(--ui-success)"
            >
              <UIcon
                name="i-lucide-circle-check"
                class="mt-px size-3.5 shrink-0"
              />
              {{ lookup.message }}
            </p>

            <p
              v-else-if="lookup.status === 'error'"
              class="flex items-start gap-1.5 text-xs text-(--ui-warning)"
            >
              <UIcon
                name="i-lucide-triangle-alert"
                class="mt-px size-3.5 shrink-0"
              />
              {{ lookup.message }}
            </p>

            <p
              v-else-if="selectedCreator.identifier"
              class="truncate text-xs text-(--ui-text-dimmed)"
            >
              {{
                formIdentifier.url(cleanIdentifier(selectedCreator.identifier))
              }}
            </p>

            <p v-else class="text-xs text-(--ui-text-dimmed)">
              You can paste the full link.
            </p>
          </div>

          <div
            v-if="selectedCreator.nameType === 'Personal'"
            class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <UFormField label="Given name" name="givenName" required>
              <UInput
                v-model="selectedCreator.givenName"
                :maxlength="MAX_CREATOR_FIELD_LENGTH"
                placeholder="Ada"
                class="w-full"
              />
            </UFormField>

            <UFormField label="Family name" name="familyName">
              <UInput
                v-model="selectedCreator.familyName"
                :maxlength="MAX_CREATOR_FIELD_LENGTH"
                placeholder="Lovelace"
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField
            v-else
            label="Organization name"
            name="givenName"
            required
          >
            <UInput
              v-model="selectedCreator.givenName"
              :maxlength="MAX_CREATOR_FIELD_LENGTH"
              placeholder="Northbridge University Data Science Core"
              class="w-full"
            />
          </UFormField>

          <UFormField
            label="Affiliation"
            name="affiliation"
            :hint="
              selectedCreator.nameType === 'Organizational'
                ? 'Optional parent institution'
                : 'Optional'
            "
          >
            <UInput
              v-model="selectedCreator.affiliation"
              :maxlength="MAX_CREATOR_FIELD_LENGTH"
              placeholder="Department of Biomedical Informatics, Northbridge University"
              icon="i-lucide-landmark"
              class="w-full"
              @update:model-value="onAffiliationInput"
            />

            <div
              v-if="lookup.affiliations.length > 1"
              class="mt-2 flex flex-wrap items-center gap-1.5"
            >
              <span class="text-xs text-(--ui-text-muted)">From ORCID:</span>

              <UButton
                v-for="option in lookup.affiliations"
                :key="option.affiliation"
                size="xs"
                :color="
                  selectedCreator.affiliation === option.affiliation
                    ? 'primary'
                    : 'neutral'
                "
                :variant="
                  selectedCreator.affiliation === option.affiliation
                    ? 'soft'
                    : 'outline'
                "
                :aria-pressed="
                  selectedCreator.affiliation === option.affiliation
                "
                @click="setAffiliation(option.affiliation, option.identifier)"
              >
                {{ option.affiliation }}
              </UButton>
            </div>
          </UFormField>

          <UFormField
            label="Affiliation ROR ID"
            name="affiliationIdentifier"
            hint="Optional"
          >
            <UInput
              v-model="selectedCreator.affiliationIdentifier"
              :maxlength="MAX_CREATOR_FIELD_LENGTH"
              :placeholder="IDENTIFIERS.ROR!.placeholder"
              :icon="IDENTIFIERS.ROR!.icon"
              :ui="{ leadingIcon: IDENTIFIERS.ROR!.iconClass }"
              :loading="affiliationLookup.status === 'loading'"
              class="w-full font-mono"
              @update:model-value="onAffiliationRorInput"
            />

            <template #help>
              <span
                :class="{
                  'text-(--ui-success)': affiliationLookup.status === 'found',
                  'text-(--ui-warning)': affiliationLookup.status === 'error',
                }"
              >
                {{
                  affiliationLookup.message ||
                  "Identifies the institution. You can paste the full ror.org link."
                }}
              </span>
            </template>
          </UFormField>
        </UForm>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-between gap-2">
          <UButton
            v-if="drawerAction === 'Add'"
            color="neutral"
            variant="ghost"
            icon="i-lucide-shuffle"
            :disabled="loading"
            @click="fillFormWithSample(selectedCreator.nameType)"
          >
            New sample
          </UButton>

          <span v-else />

          <div class="flex items-center gap-2">
            <UButton
              color="neutral"
              variant="outline"
              :disabled="loading"
              @click="showCreatorDrawer = false"
            >
              Cancel
            </UButton>

            <UButton
              color="primary"
              :loading="loading"
              icon="i-lucide-check"
              @click="createForm?.submit()"
            >
              {{ drawerAction === "Add" ? "Add creator" : "Save changes" }}
            </UButton>
          </div>
        </div>
      </template>
    </USlideover>

    <!-- Remove modal -->
    <UModal
      v-model:open="showRemoveModal"
      title="Remove this creator?"
      :dismissible="!loading"
    >
      <template #body>
        <p class="text-sm text-(--ui-text-muted)">
          <span class="font-medium text-(--ui-text)">
            {{ creatorToRemove ? displayName(creatorToRemove) : "" }}
          </span>
          will no longer be credited on this collection. You can add them back
          at any time before the next version is published.
        </p>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            :disabled="loading"
            @click="showRemoveModal = false"
          >
            Cancel
          </UButton>

          <UButton
            color="error"
            :loading="loading"
            icon="i-lucide-trash-2"
            @click="removeCreator"
          >
            Remove creator
          </UButton>
        </div>
      </template>
    </UModal>
  </UContainer>
</template>
