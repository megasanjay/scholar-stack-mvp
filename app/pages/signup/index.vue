<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

const { loggedIn } = useUserSession();

if (loggedIn.value) {
  await navigateTo("/dashboard");
}

definePageMeta({
  layout: "auth",
});

useSeoMeta({
  title: "Signup",
});

const toast = useToast();
const loading = ref(false);

const showPassword = ref(false);

const schema = z
  .object({
    emailAddress: z.email(),
    familyName: z.string().trim().min(1, "Family name is required"),
    givenName: z.string().trim().min(1, "Given name is required"),
    password: newPasswordSchema,
  })
  .refine((data) => !passwordContainsPersonalInfo(data.password, data), {
    message: "Must not contain your name or email address",
    path: ["password"],
  });

type Schema = z.output<typeof schema>;

// Demo details are only prefilled in development builds
const isDev = import.meta.dev;

const state = reactive({
  emailAddress: isDev ? "marie.curie@sciconnect.io" : "",
  familyName: isDev ? "Curie" : "",
  givenName: isDev ? "Marie" : "",
  password: isDev ? "Radium-Polonium-1898!" : "",
});

const passwordChecks = computed(() => [
  ...PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(state.password),
  })),
  {
    id: "personal",
    label: "Doesn't contain your name or email",
    met:
      state.password.length > 0 &&
      !passwordContainsPersonalInfo(state.password, state),
  },
]);

async function onSubmit(event: FormSubmitEvent<Schema>) {
  const body = {
    emailAddress: event.data.emailAddress,
    familyName: event.data.familyName,
    givenName: event.data.givenName,
    password: event.data.password,
  };

  loading.value = true;

  await $fetch("/api/auth/signup", {
    body,
    method: "POST",
  })
    .then(async () => {
      toast.add({
        title: "Account created successfully",
        color: "success",
        description: "You can now login",
        icon: "i-lucide-circle-check",
      });
      await navigateTo("/login");
    })
    .catch((error) => {
      console.error(error.data);
      toast.add({
        title: "Error creating account",
        color: "error",
        description: error.data?.statusMessage,
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      loading.value = false;
    });
}
</script>

<template>
  <div class="flex flex-col gap-8">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Create your account</h1>

      <p class="text-muted mt-2">
        Already have an account?
        <NuxtLink
          to="/login"
          class="font-semibold text-blue-600 hover:underline dark:text-cyan-400"
        >
          Sign in
        </NuxtLink>
      </p>
    </div>

    <UAlert
      color="neutral"
      variant="subtle"
      title="Invite only"
      description="If you don't have an invite, contact us at support@sciconnect.io."
      icon="i-lucide-lock"
    />

    <AppOrcidButton label="Sign up with ORCID" />

    <UForm
      :schema="schema"
      :state="state"
      class="flex flex-col gap-5"
      @submit="onSubmit"
    >
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <UFormField label="Given name" name="givenName">
          <UInput
            v-model="state.givenName"
            :maxlength="MAX_USER_NAME_LENGTH"
            type="text"
            size="xl"
            placeholder="Ada"
            autocomplete="given-name"
          />
        </UFormField>

        <UFormField label="Family name" name="familyName">
          <UInput
            v-model="state.familyName"
            :maxlength="MAX_USER_NAME_LENGTH"
            type="text"
            size="xl"
            placeholder="Lovelace"
            autocomplete="family-name"
          />
        </UFormField>
      </div>

      <UFormField label="Email address" name="emailAddress">
        <UInput
          v-model="state.emailAddress"
          type="email"
          size="xl"
          icon="i-lucide-mail"
          placeholder="you@university.edu"
          autocomplete="email"
        />
      </UFormField>

      <UFormField label="Password" name="password">
        <UInput
          v-model="state.password"
          :type="showPassword ? 'text' : 'password'"
          size="xl"
          icon="i-lucide-key-round"
          placeholder="••••••••••••"
          autocomplete="new-password"
          :maxlength="PASSWORD_MAX_LENGTH"
          aria-describedby="password-requirements"
          :ui="{ trailing: 'pe-1' }"
        >
          <template #trailing>
            <UButton
              color="neutral"
              variant="link"
              size="sm"
              :icon="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
              :aria-label="showPassword ? 'Hide password' : 'Show password'"
              @click="showPassword = !showPassword"
            />
          </template>
        </UInput>

        <ul
          id="password-requirements"
          class="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2"
          aria-live="polite"
        >
          <li
            v-for="check in passwordChecks"
            :key="check.id"
            class="flex items-center gap-1.5 transition-colors"
            :class="
              check.met ? 'text-green-700 dark:text-green-400' : 'text-dimmed'
            "
          >
            <UIcon
              :name="check.met ? 'i-lucide-circle-check' : 'i-lucide-circle'"
              class="size-4 shrink-0"
            />

            <span>{{ check.label }}</span>

            <span class="sr-only">{{ check.met ? "(met)" : "(not met)" }}</span>
          </li>
        </ul>
      </UFormField>

      <UButton
        type="submit"
        size="xl"
        block
        trailing-icon="i-lucide-arrow-right"
        :loading="loading"
        class="mt-2"
      >
        Create account
      </UButton>
    </UForm>

    <p class="text-dimmed text-center text-xs">
      By creating an account, you agree to our
      <NuxtLink to="/" class="underline hover:text-current">
        Terms of Service</NuxtLink
      >
      and
      <NuxtLink to="/" class="underline hover:text-current">
        Privacy Policy</NuxtLink
      >.
    </p>
  </div>
</template>
