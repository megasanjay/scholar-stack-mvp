<script setup lang="ts">
import type { FormSubmitEvent } from "#ui/types";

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

// Not `icon`: with a hidden indicator, the radio group draws that itself
const categories = [
  {
    label: "Bug report",
    description: "Something is broken or behaves unexpectedly.",
    value: "bug",
    tileIcon: "i-lucide-bug",
    color: iconColors.red.tile,
  },
  {
    label: "Feature request",
    description: "An idea for something new or a better way to do it.",
    value: "feature",
    tileIcon: "i-lucide-lightbulb",
    color: iconColors.amber.tile,
  },
  {
    label: "Question",
    description: "You're stuck or not sure how something works.",
    value: "question",
    tileIcon: "i-lucide-circle-help",
    color: iconColors.sky.tile,
  },
  {
    label: "General",
    description: "Anything else you'd like to tell us.",
    value: "general",
    tileIcon: "i-lucide-message-circle",
    color: iconColors.pink.tile,
  },
];

const otherWays = [
  {
    title: "Prefer GitHub?",
    description:
      "Open an issue to report a bug or request a feature in public, and follow along as we work on it.",
    icon: "i-simple-icons-github",
    color: iconColors.neutral.tile,
    to: "https://github.com/fairdataihub/sciconnect/issues/new",
    external: true,
  },
  {
    title: "Looking for help?",
    description:
      "The docs cover workspaces, collections, resources and publishing.",
    icon: "i-lucide-book-open",
    color: iconColors.indigo.tile,
    to: "/docs",
    external: false,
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
  <div>
    <div class="border-default relative isolate overflow-hidden border-b">
      <div
        class="absolute inset-0 -z-10 bg-[radial-gradient(var(--ui-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] [background-size:22px_22px]"
        aria-hidden="true"
      />

      <div
        class="absolute -top-40 left-1/2 -z-10 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-amber-400/20 to-pink-500/20 blur-3xl"
        aria-hidden="true"
      />

      <UContainer class="py-12 sm:py-16">
        <h1
          class="text-highlighted text-4xl font-bold tracking-tight text-balance sm:text-5xl"
        >
          Help us make
          <span
            class="bg-gradient-to-r from-amber-600 to-pink-600 bg-clip-text text-transparent dark:from-amber-400 dark:to-pink-400"
          >
            SciConnect better
          </span>
        </h1>

        <p class="text-muted mt-4 max-w-2xl text-lg text-pretty">
          SciConnect is still early. Tell us what's working, what's broken and
          what's missing. Every message is read by the team.
        </p>
      </UContainer>
    </div>

    <UContainer>
      <div class="grid gap-8 py-8 sm:py-12 lg:grid-cols-3">
        <div class="lg:col-span-2">
          <section
            v-if="submitted"
            aria-live="polite"
            class="border-default bg-default flex flex-col items-center gap-4 rounded-2xl border px-6 py-16 text-center"
          >
            <IconTile
              :color="iconColors.emerald.tile"
              icon="i-lucide-circle-check"
              size="lg"
            />

            <div class="flex flex-col gap-1">
              <h2 class="text-highlighted text-xl font-semibold">
                Thanks for your feedback
              </h2>

              <p class="text-muted max-w-md text-sm">
                <template v-if="state.allowContact && state.email">
                  We'll reach out at
                  <span class="text-highlighted font-medium">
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
            class="border-default bg-default overflow-hidden rounded-2xl border"
            @submit="onSubmit"
          >
            <div class="flex flex-col gap-6 p-6">
              <UFormField label="What kind of feedback?" name="category">
                <URadioGroup
                  v-model="state.category"
                  :items="categories"
                  variant="card"
                  indicator="hidden"
                  color="neutral"
                  :ui="{
                    fieldset: 'grid gap-3 sm:grid-cols-2',
                    item: 'rounded-xl p-4',
                    wrapper: 'items-start gap-0 text-start',
                  }"
                >
                  <template #label="{ item }">
                    <span class="flex items-center gap-3">
                      <IconTile :color="item.color" :icon="item.tileIcon" />

                      <span class="text-highlighted font-semibold">
                        {{ item.label }}
                      </span>
                    </span>
                  </template>

                  <template #description="{ item }">
                    <span class="mt-2 block">{{ item.description }}</span>
                  </template>
                </URadioGroup>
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

              <USeparator type="dashed" />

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
              class="border-default bg-muted flex flex-col-reverse items-stretch justify-between gap-3 border-t px-6 py-3 sm:flex-row sm:items-center"
            >
              <span class="text-dimmed flex items-center gap-1.5 text-sm">
                <UIcon name="i-lucide-lock" class="size-4 shrink-0" />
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

        <aside aria-label="Other ways to reach us">
          <ul class="flex flex-col gap-4">
            <li v-for="way in otherWays" :key="way.title">
              <NuxtLink
                :to="way.to"
                :target="way.external ? '_blank' : undefined"
                class="group border-default bg-default hover:border-inverted focus-visible:outline-primary flex h-full gap-4 rounded-2xl border p-5 transition-colors"
              >
                <IconTile :color="way.color" :icon="way.icon" size="md" />

                <div>
                  <p
                    class="text-highlighted flex items-center gap-1 font-semibold"
                  >
                    {{ way.title }}

                    <UIcon
                      :name="
                        way.external
                          ? 'i-lucide-external-link'
                          : 'i-lucide-arrow-right'
                      "
                      class="size-4 transition-transform group-hover:translate-x-1"
                    />
                  </p>

                  <p class="text-muted mt-1 text-sm">{{ way.description }}</p>
                </div>
              </NuxtLink>
            </li>
          </ul>
        </aside>
      </div>
    </UContainer>
  </div>
</template>
