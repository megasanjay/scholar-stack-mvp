<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

definePageMeta({
  layout: "dashboard-root",
  middleware: ["auth"],
  skeleton: "form",
});

useSeoMeta({
  title: "Profile",
});

const toast = useToast();
const { $dayjs } = useNuxtApp();
const { clear, fetch: refreshSession } = useUserSession();

const NAME_MAX = 100;
const AFFILIATION_MAX = 200;

const { data: profile, error, refresh } = await useFetch("/api/user");

if (error.value) {
  console.error(error.value);

  toast.add({
    title: "Something went wrong",
    color: "error",
    description: "We couldn't load your profile",
    icon: "i-lucide-circle-alert",
  });

  await navigateTo("/dashboard");
}

const fullName = computed(() =>
  [profile.value?.givenName, profile.value?.familyName]
    .filter(Boolean)
    .join(" "),
);

/**
 * Details form
 */
const schema = z.object({
  givenName: z
    .string()
    .trim()
    .min(1, "Given name is required")
    .max(NAME_MAX, `Must be ${NAME_MAX} characters or fewer`),
  familyName: z
    .string()
    .trim()
    .max(NAME_MAX, `Must be ${NAME_MAX} characters or fewer`),
  affiliation: z
    .string()
    .trim()
    .max(AFFILIATION_MAX, `Must be ${AFFILIATION_MAX} characters or fewer`),
  contactEmailAddress: z
    .string()
    .trim()
    .pipe(z.union([z.literal(""), z.email("Enter a valid email address")])),
  website: z
    .string()
    .trim()
    .pipe(
      z.union([
        z.literal(""),
        z.url({
          error: "Enter a full URL, starting with https://",
          protocol: /^https?$/,
        }),
      ]),
    ),
});

type Schema = z.output<typeof schema>;

const FIELDS = [
  "givenName",
  "familyName",
  "affiliation",
  "contactEmailAddress",
  "website",
] as const;

const savedValues = (): Schema => ({
  givenName: profile.value?.givenName ?? "",
  familyName: profile.value?.familyName ?? "",
  affiliation: profile.value?.affiliation ?? "",
  contactEmailAddress: profile.value?.contactEmailAddress ?? "",
  website: profile.value?.website ?? "",
});

const state = reactive<Schema>(savedValues());

const isDirty = computed(() => {
  const saved = savedValues();

  return FIELDS.some((field) => state[field].trim() !== saved[field]);
});

const resetForm = () => Object.assign(state, savedValues());

const saveLoading = ref(false);

const updateProfile = async (event: FormSubmitEvent<Schema>) => {
  saveLoading.value = true;

  try {
    await $fetch("/api/user", {
      body: event.data,
      method: "PUT",
    });

    await Promise.all([refresh(), refreshSession()]);
    resetForm();

    toast.add({
      title: "Profile updated",
      color: "success",
      description: "Your changes have been saved.",
      icon: "i-lucide-circle-check",
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: "We couldn't update your profile",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saveLoading.value = false;
  }
};

/**
 * Profile image
 */
const imageChanged = () => Promise.all([refresh(), refreshSession()]);

/**
 * ORCID
 */
const route = useRoute();

// Hidden when ORCID isn't set up on this server
const { data: providers } = await useFetch("/api/auth/providers", {
  key: "auth-providers",
});

onMounted(() => {
  // Set by /api/auth/orcid after connecting ORCID from this page
  const notice = orcidOutcomeNotice(route.query.orcid);

  if (notice) {
    toast.add({
      ...notice,
      icon:
        notice.color === "success"
          ? "i-lucide-circle-check"
          : "i-lucide-circle-alert",
    });
  }

  // Drop the query so a reload doesn't repeat the toast
  if (route.query.orcid) {
    navigateTo(
      { query: { ...route.query, orcid: undefined } },
      { replace: true },
    );
  }
});

const orcidUnlinkLoading = ref(false);

const unlinkOrcid = async () => {
  orcidUnlinkLoading.value = true;

  try {
    await $fetch("/api/user/linked-accounts/orcid", { method: "DELETE" });

    await refresh();

    toast.add({
      title: "ORCID disconnected",
      color: "success",
      description: "You can no longer sign in with ORCID.",
      icon: "i-lucide-circle-check",
    });
  } catch (err) {
    console.error(err);

    toast.add({
      title: "ORCID not disconnected",
      color: "error",
      description:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        "We couldn't disconnect your ORCID iD",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    orcidUnlinkLoading.value = false;
  }
};

/**
 * Delete account
 */
const deleteModalOpen = ref(false);
const deletePassword = ref("");
const deleteError = ref("");
const deleteLoading = ref(false);

watch(deleteModalOpen, (isOpen) => {
  if (!isOpen) {
    deletePassword.value = "";
    deleteError.value = "";
  }
});

const deleteAccount = async () => {
  if (!deletePassword.value) return;

  deleteLoading.value = true;
  deleteError.value = "";

  try {
    await $fetch("/api/user", {
      // Accounts made through ORCID have no password and confirm with their
      // login email address instead
      body: profile.value?.hasPassword
        ? { password: deletePassword.value }
        : { emailAddress: deletePassword.value },
      method: "DELETE",
    });

    await clear();

    toast.add({
      title: "Account deleted",
      color: "success",
      description: "Your account has been deleted. Sorry to see you go.",
      icon: "i-lucide-circle-check",
    });

    await navigateTo("/");
  } catch (err) {
    console.error(err);

    // The API explains refusals, e.g. a workspace with no admin to promote
    deleteError.value =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
      "We couldn't delete your account";
  } finally {
    deleteLoading.value = false;
  }
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader :ui="{ root: 'border-b-0' }">
        <template #title>
          <div class="flex items-center gap-4">
            <UAvatar
              size="3xl"
              :src="personAvatarUrl(profile?.id, profile?.imageUrl)"
              :alt="fullName"
            />

            <div class="flex min-w-0 flex-col gap-1">
              <span class="truncate">{{ fullName || "Your profile" }}</span>

              <div
                class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-normal text-(--ui-text-muted)"
              >
                <span class="flex items-center gap-1.5">
                  <UIcon name="i-lucide-mail" class="size-4" />
                  {{ profile?.emailAddress }}
                </span>

                <span
                  v-if="profile?.affiliation"
                  class="flex items-center gap-1.5"
                >
                  <UIcon name="i-lucide-building-2" class="size-4" />
                  {{ profile.affiliation }}
                </span>

                <span class="flex items-center gap-1.5">
                  <UIcon name="i-lucide-calendar" class="size-4" />
                  Joined {{ $dayjs(profile?.created).format("MMMM YYYY") }}
                </span>
              </div>
            </div>
          </div>
        </template>

        <template #links>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-layout-dashboard"
            to="/dashboard"
          >
            <span class="w-max">
              {{ profile?.workspaceCount }}
              {{ profile?.workspaceCount === 1 ? "workspace" : "workspaces" }}
            </span>
          </UButton>
        </template>
      </UPageHeader>

      <UPageBody>
        <div class="flex flex-col gap-8">
          <!-- Image -->
          <ImageUpload
            url="/api/user/image"
            title="Profile picture"
            description="Shown next to your name in shared workspaces. Anyone with its link can open it."
            :image-url="profile?.imageUrl"
            :fallback="personAvatarUrl(profile?.id)"
            :on-changed="imageChanged"
          />

          <!-- Details -->
          <UForm
            :schema="schema"
            :state="state"
            class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
            @submit="updateProfile"
          >
            <div class="flex flex-col gap-1 px-6 pt-5">
              <h2 class="text-lg font-semibold">Personal details</h2>

              <p class="text-sm text-(--ui-text-muted)">
                Shown to people you collaborate with in shared workspaces.
              </p>
            </div>

            <div class="flex flex-col gap-5 p-6">
              <div class="grid gap-5 sm:grid-cols-2">
                <UFormField label="Given name" name="givenName" required>
                  <UInput
                    v-model="state.givenName"
                    placeholder="e.g. Ada"
                    autocomplete="given-name"
                    :maxlength="NAME_MAX"
                    class="w-full"
                    size="lg"
                  />
                </UFormField>

                <UFormField label="Family name" name="familyName">
                  <UInput
                    v-model="state.familyName"
                    placeholder="e.g. Lovelace"
                    autocomplete="family-name"
                    :maxlength="NAME_MAX"
                    class="w-full"
                    size="lg"
                  />
                </UFormField>
              </div>

              <UFormField
                label="Affiliation"
                name="affiliation"
                help="Your university, lab or organization."
              >
                <UInput
                  v-model="state.affiliation"
                  placeholder="e.g. University of California San Diego"
                  autocomplete="organization"
                  icon="i-lucide-building-2"
                  :maxlength="AFFILIATION_MAX"
                  class="w-full"
                  size="lg"
                />
              </UFormField>

              <div class="grid gap-5 sm:grid-cols-2">
                <UFormField
                  label="Contact email"
                  name="contactEmailAddress"
                  help="If different from the email you log in with."
                >
                  <UInput
                    v-model="state.contactEmailAddress"
                    type="email"
                    placeholder="you@lab.org"
                    autocomplete="email"
                    icon="i-lucide-at-sign"
                    class="w-full"
                    size="lg"
                  />
                </UFormField>

                <UFormField label="Website" name="website">
                  <UInput
                    v-model="state.website"
                    type="url"
                    placeholder="https://"
                    autocomplete="url"
                    icon="i-lucide-globe"
                    class="w-full"
                    size="lg"
                  />
                </UFormField>
              </div>
            </div>

            <div
              class="flex items-center justify-between gap-3 border-t border-(--ui-border) bg-(--ui-bg-muted) px-6 py-3"
            >
              <span
                class="flex items-center gap-1.5 text-sm"
                :class="
                  isDirty ? 'text-(--ui-warning)' : 'text-(--ui-text-dimmed)'
                "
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
                  icon="i-lucide-save"
                  :loading="saveLoading"
                  :disabled="!isDirty"
                >
                  Save changes
                </UButton>
              </div>
            </div>
          </UForm>

          <!-- Account -->
          <section
            class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
          >
            <div class="flex flex-col gap-1 px-6 pt-5 pb-4">
              <h2 class="text-lg font-semibold">Account</h2>

              <p class="text-sm text-(--ui-text-muted)">
                How you sign in to {{ APP_NAME }}.
              </p>
            </div>

            <dl
              class="divide-y divide-(--ui-border) border-t border-(--ui-border)"
            >
              <div
                class="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <dt class="text-sm text-(--ui-text-muted)">Login email</dt>

                <dd class="flex items-center gap-2">
                  <span class="text-sm font-medium">
                    {{ profile?.emailAddress }}
                  </span>

                  <UBadge
                    :color="profile?.emailVerified ? 'success' : 'warning'"
                    :icon="
                      profile?.emailVerified
                        ? 'i-lucide-badge-check'
                        : 'i-lucide-circle-alert'
                    "
                    variant="subtle"
                    size="sm"
                  >
                    {{ profile?.emailVerified ? "Verified" : "Not verified" }}
                  </UBadge>
                </dd>
              </div>

              <div
                class="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <dt class="text-sm text-(--ui-text-muted)">ORCID</dt>

                <dd
                  v-if="!profile?.orcid && !providers?.orcid"
                  class="text-sm text-(--ui-text-muted)"
                >
                  Not available
                </dd>

                <dd
                  v-else-if="profile?.orcid"
                  class="flex flex-wrap items-center gap-2"
                >
                  <UIcon
                    name="i-simple-icons-orcid"
                    class="size-4 text-[#A6CE39]"
                  />

                  <a
                    :href="orcidUrl(profile.orcid)"
                    target="_blank"
                    rel="noopener"
                    class="font-mono text-sm font-medium hover:underline"
                  >
                    {{ orcidUrl(profile.orcid) }}
                  </a>

                  <UTooltip
                    :disabled="profile.hasPassword"
                    text="You sign in with ORCID, so it can't be disconnected"
                  >
                    <UButton
                      color="neutral"
                      variant="ghost"
                      size="sm"
                      :loading="orcidUnlinkLoading"
                      :disabled="!profile.hasPassword"
                      @click="unlinkOrcid"
                    >
                      Disconnect
                    </UButton>
                  </UTooltip>
                </dd>

                <dd v-else-if="providers?.orcid">
                  <UButton
                    to="/api/auth/orcid?intent=link"
                    external
                    color="neutral"
                    variant="outline"
                    size="sm"
                    icon="i-simple-icons-orcid"
                    :ui="{ leadingIcon: 'text-[#A6CE39]' }"
                  >
                    Connect ORCID
                  </UButton>
                </dd>
              </div>

              <div
                class="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <dt class="text-sm text-(--ui-text-muted)">Member since</dt>

                <dd class="text-sm font-medium">
                  {{ $dayjs(profile?.created).format("MMMM D, YYYY") }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- Danger zone -->
          <section
            class="flex flex-col gap-4 rounded-xl border border-(--ui-error)/40 bg-(--ui-bg) p-6 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="flex flex-col gap-1">
              <h2 class="font-semibold">Delete account</h2>

              <p class="text-sm text-(--ui-text-muted)">
                Permanently remove your account. Collections you've made are
                kept in their workspaces.
              </p>
            </div>

            <UModal
              v-model:open="deleteModalOpen"
              title="Delete your account?"
              :dismissible="!deleteLoading"
              :ui="{ footer: 'justify-end' }"
            >
              <UButton
                color="error"
                variant="soft"
                icon="i-lucide-trash-2"
                class="shrink-0"
              >
                Delete account
              </UButton>

              <template #body>
                <form
                  class="flex flex-col gap-4"
                  @submit.prevent="deleteAccount"
                >
                  <UAlert
                    color="error"
                    variant="subtle"
                    icon="i-lucide-triangle-alert"
                    title="This action cannot be undone"
                    description="You'll lose access to every workspace. Shared workspaces carry on without you, and if you're their only owner an admin takes over."
                  />

                  <UFormField
                    v-if="profile?.hasPassword"
                    label="Enter your password to confirm"
                    name="password"
                    :error="deleteError || undefined"
                  >
                    <UInput
                      v-model="deletePassword"
                      type="password"
                      autocomplete="current-password"
                      placeholder="••••••••"
                      class="w-full"
                    />
                  </UFormField>

                  <UFormField
                    v-else
                    :label="`Type ${profile?.emailAddress} to confirm`"
                    name="emailAddress"
                    :error="deleteError || undefined"
                  >
                    <UInput
                      v-model="deletePassword"
                      type="email"
                      autocomplete="off"
                      class="w-full"
                    />
                  </UFormField>
                </form>
              </template>

              <template #footer>
                <UButton
                  color="neutral"
                  variant="ghost"
                  :disabled="deleteLoading"
                  @click="deleteModalOpen = false"
                >
                  Cancel
                </UButton>

                <UButton
                  color="error"
                  icon="i-lucide-trash-2"
                  :loading="deleteLoading"
                  :disabled="!deletePassword"
                  @click="deleteAccount"
                >
                  Delete account
                </UButton>
              </template>
            </UModal>
          </section>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
