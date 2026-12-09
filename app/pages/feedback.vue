<script setup lang="ts">
import type { FormSubmitEvent, RadioGroupItem } from "#ui/types";

definePageMeta({
  layout: "public",
});

useSeoMeta({
  title: "Feedback",
  description: "Tell us what is working, what is broken and what is missing.",
});

const toast = useToast();
const { loggedIn, user } = useUserSession();

const SUBJECT_MAX = FEEDBACK_SUBJECT_MAX;
const MESSAGE_MAX = FEEDBACK_MESSAGE_MAX;

const categories: RadioGroupItem[] = [
  {
    label: "Bug report",
    description: "Something is broken or behaves unexpectedly.",
    value: "bug",
  },
  {
    label: "Feature request",
    description: "An idea for something new or a better way to do it.",
    value: "feature",
  },
  {
    label: "Question",
    description: "You're stuck or not sure how something works.",
    value: "question",
  },
  {
    label: "General",
    description: "Anything else you'd like to tell us.",
    value: "general",
  },
];

const areas = [...FEEDBACK_AREAS];

const ratings = [
  { value: 1, icon: "i-lucide-angry", label: "Very unhappy" },
  { value: 2, icon: "i-lucide-frown", label: "Unhappy" },
  { value: 3, icon: "i-lucide-meh", label: "Neutral" },
  { value: 4, icon: "i-lucide-smile", label: "Happy" },
  { value: 5, icon: "i-lucide-laugh", label: "Very happy" },
];

const schema = feedbackSchema;

type Schema = FeedbackInput;

const initialState = (): Schema => ({
  category: "general",
  rating: undefined,
  area: undefined,
  subject: "",
  message: "",
  email: user.value?.emailAddress ?? "",
  allowContact: true,
});

const state = reactive<Schema>(initialState());

// The session may resolve after the first render
watch(
  () => user.value?.emailAddress,
  (email) => {
    if (email && !state.email) state.email = email;
  },
);

const messagePlaceholder = computed(() => {
  switch (state.category) {
    case "bug":
      return "What did you do, what did you expect, and what happened instead?";
    case "feature":
      return "What are you trying to do, and how would this help?";
    case "question":
      return "What are you trying to figure out?";
    default:
      return "Share your thoughts…";
  }
});

const submitting = ref(false);
const submitted = ref(false);

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
  submitting.value = true;

  try {
    await $fetch("/api/feedback", {
      body: event.data,
      method: "POST",
    });

    submitted.value = true;
  } catch (err) {
    console.error(err);

    const tooMany = (err as { statusCode?: number })?.statusCode === 429;

    toast.add({
      title: tooMany ? "Slow down a little" : "Something went wrong",
      color: "error",
      description: tooMany
        ? "You've sent a lot of feedback recently. Please try again in a few minutes."
        : "We couldn't send your feedback",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    submitting.value = false;
  }
};

const resetForm = () => {
  Object.assign(state, initialState());
  submitted.value = false;
};
</script>

<template>
  <UContainer>
    <UPage>
      <UPageHeader
        title="Send us feedback"
        description="SciConnect is still early. Tell us what's working, what's broken and what's missing: every message is read by the team."
        :ui="{ root: 'border-b-0' }"
      />

      <UPageBody>
        <div class="grid gap-8 lg:grid-cols-3">
          <!-- Form -->
          <div class="lg:col-span-2">
            <section
              v-if="submitted"
              class="flex flex-col items-center gap-4 rounded-xl border border-(--ui-border) bg-(--ui-bg) px-6 py-16 text-center"
            >
              <div
                class="flex size-14 items-center justify-center rounded-full bg-(--ui-success)/10"
              >
                <UIcon
                  name="i-lucide-circle-check"
                  class="size-8 text-(--ui-success)"
                />
              </div>

              <div class="flex flex-col gap-1">
                <h2 class="text-xl font-semibold">Thanks for your feedback</h2>

                <p class="max-w-md text-sm text-(--ui-text-muted)">
                  <template v-if="state.allowContact && state.email">
                    We'll reach out at
                    <span class="font-medium text-(--ui-text)">
                      {{ state.email }}
                    </span>
                    if we need more details.
                  </template>

                  <template v-else>
                    It helps us decide what to build and fix next.
                  </template>
                </p>
              </div>

              <div class="flex flex-wrap justify-center gap-2">
                <UButton
                  color="neutral"
                  variant="outline"
                  icon="i-lucide-message-square-plus"
                  @click="resetForm"
                >
                  Send more feedback
                </UButton>

                <UButton
                  :to="loggedIn ? '/dashboard' : '/'"
                  icon="i-lucide-arrow-right"
                  trailing
                >
                  {{ loggedIn ? "Back to dashboard" : "Back to home" }}
                </UButton>
              </div>
            </section>

            <UForm
              v-else
              :schema="schema"
              :state="state"
              class="overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-bg)"
              @submit="onSubmit"
            >
              <div class="flex flex-col gap-6 p-6">
                <UFormField label="What kind of feedback?" name="category">
                  <URadioGroup
                    v-model="state.category"
                    :items="categories"
                    variant="card"
                    indicator="hidden"
                    :ui="{ fieldset: 'grid gap-3 sm:grid-cols-2' }"
                  />
                </UFormField>

                <UFormField
                  label="How do you feel about SciConnect?"
                  name="rating"
                  hint="Optional"
                >
                  <div class="flex flex-wrap gap-2">
                    <UTooltip
                      v-for="rating in ratings"
                      :key="rating.value"
                      :text="rating.label"
                    >
                      <UButton
                        :icon="rating.icon"
                        :aria-label="rating.label"
                        :aria-pressed="state.rating === rating.value"
                        size="xl"
                        square
                        :color="
                          state.rating === rating.value ? 'primary' : 'neutral'
                        "
                        :variant="
                          state.rating === rating.value ? 'soft' : 'ghost'
                        "
                        @click="
                          state.rating =
                            state.rating === rating.value
                              ? undefined
                              : rating.value
                        "
                      />
                    </UTooltip>
                  </div>
                </UFormField>

                <UFormField
                  label="Which part of SciConnect?"
                  name="area"
                  hint="Optional"
                >
                  <USelect
                    v-model="state.area"
                    :items="areas"
                    placeholder="Select an area"
                    class="w-full sm:w-72"
                    size="lg"
                  />
                </UFormField>

                <UFormField label="Summary" name="subject" required>
                  <UInput
                    v-model="state.subject"
                    placeholder="A short title for your feedback"
                    :maxlength="SUBJECT_MAX"
                    class="w-full"
                    size="lg"
                  />
                </UFormField>

                <UFormField
                  label="Details"
                  name="message"
                  required
                  :help="`${state.message.length} / ${MESSAGE_MAX}`"
                >
                  <UTextarea
                    v-model="state.message"
                    :placeholder="messagePlaceholder"
                    :maxlength="MESSAGE_MAX"
                    :rows="6"
                    autoresize
                    class="w-full"
                    size="lg"
                  />
                </UFormField>

                <USeparator />

                <div class="flex flex-col gap-4">
                  <UFormField
                    label="Email"
                    name="email"
                    :help="
                      loggedIn
                        ? 'Filled in from your account.'
                        : 'Leave blank to send feedback anonymously.'
                    "
                  >
                    <UInput
                      v-model="state.email"
                      type="email"
                      placeholder="you@lab.org"
                      autocomplete="email"
                      icon="i-lucide-at-sign"
                      class="w-full sm:w-96"
                      size="lg"
                    />
                  </UFormField>

                  <UCheckbox
                    v-model="state.allowContact"
                    name="allowContact"
                    :disabled="!state.email"
                    label="You can contact me about this feedback"
                  />
                </div>
              </div>

              <div
                class="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-(--ui-border) bg-(--ui-bg-muted) px-6 py-3 sm:flex-row sm:items-center"
              >
                <span
                  class="flex items-center gap-1.5 text-sm text-(--ui-text-dimmed)"
                >
                  <UIcon name="i-lucide-lock" class="size-4" />
                  Only the SciConnect team can see your feedback.
                </span>

                <UButton
                  type="submit"
                  icon="i-lucide-send"
                  :loading="submitting"
                  class="justify-center"
                >
                  Send feedback
                </UButton>
              </div>
            </UForm>
          </div>

          <!-- Sidebar -->
          <aside class="flex flex-col gap-4">
            <UCard>
              <div class="flex flex-col gap-3">
                <div class="flex items-center gap-2">
                  <UIcon
                    name="i-simple-icons-github"
                    class="size-5 text-(--ui-text-highlighted)"
                  />

                  <h2 class="font-semibold">Prefer GitHub?</h2>
                </div>

                <p class="text-sm text-(--ui-text-muted)">
                  Open an issue to report a bug or request a feature in public,
                  and follow along as we work on it.
                </p>

                <UButton
                  to="https://github.com/fairdataihub/sciconnect/issues/new"
                  target="_blank"
                  color="neutral"
                  variant="outline"
                  trailing-icon="i-lucide-external-link"
                  class="self-start"
                >
                  Open an issue
                </UButton>
              </div>
            </UCard>

            <UCard>
              <div class="flex flex-col gap-3">
                <div class="flex items-center gap-2">
                  <UIcon
                    name="i-lucide-book-open"
                    class="size-5 text-(--ui-text-highlighted)"
                  />

                  <h2 class="font-semibold">Looking for help?</h2>
                </div>

                <p class="text-sm text-(--ui-text-muted)">
                  The docs cover workspaces, collections, resources and
                  publishing.
                </p>

                <UButton
                  to="/docs"
                  color="neutral"
                  variant="outline"
                  trailing-icon="i-lucide-arrow-right"
                  class="self-start"
                >
                  Read the docs
                </UButton>
              </div>
            </UCard>
          </aside>
        </div>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
