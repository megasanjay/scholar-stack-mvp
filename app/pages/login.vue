<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";

const { loggedIn } = useUserSession();
const route = useRoute();

// The page that sent them here, checked so it can only be on this site
const redirectTo = computed(() => safeRedirectPath(route.query.redirect));

if (loggedIn.value) {
  await navigateTo(redirectTo.value);
}

definePageMeta({
  layout: "auth",
});

useSeoMeta({
  title: "Login",
});

const toast = useToast();
const loading = ref(false);

// Set by /api/auth/orcid when ORCID sign-in doesn't work out
const orcidNotice = computed(() => orcidOutcomeNotice(route.query.orcid));

// Set by the auth middleware when a page needs an account
const loginRequired = computed(() => route.query.required === "1");

const showPassword = ref(false);

const schema = z.object({
  emailAddress: z.email(),
  password: z.string().min(8, "Must be at least 8 characters"),
});

type Schema = z.output<typeof schema>;

// Demo credentials are only prefilled in development builds
const isDev = import.meta.dev;

const state = reactive({
  emailAddress: isDev ? "marie.curie@sciconnect.io" : "",
  password: isDev ? "Radium-Polonium-1898!" : "",
});

// Development only: the ghost account hosts the curated collections
const ghostLoading = ref(false);

async function signInAsGhost() {
  ghostLoading.value = true;

  await $fetch("/api/auth/dev/ghost", { method: "POST" })
    .then(() => {
      window.location.href = "/workspaces/ghost-curated";
    })
    .catch((error) => {
      toast.add({
        title: "Could not sign in as the ghost account",
        color: "error",
        description: error.data?.statusMessage,
        icon: "i-lucide-circle-alert",
      });
    })
    .finally(() => {
      ghostLoading.value = false;
    });
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  const body = {
    emailAddress: event.data.emailAddress,
    password: event.data.password,
  };

  loading.value = true;

  await $fetch("/api/auth/login", {
    body,
    method: "POST",
  })
    .then(() => {
      toast.add({
        title: "Login successful",
        color: "success",
        description: "You can now access your account",
        icon: "i-lucide-circle-check",
      });

      window.location.href = redirectTo.value;
    })
    .catch((error) => {
      console.error(error.data);

      toast.add({
        title: "Error logging in",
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
      <h1 class="text-3xl font-bold tracking-tight">Welcome back</h1>

      <p class="text-muted mt-2">
        Don't have an account?
        <NuxtLink
          to="/signup"
          class="font-semibold text-blue-600 hover:underline dark:text-cyan-400"
        >
          Sign up
        </NuxtLink>
      </p>
    </div>

    <UAlert
      v-if="loginRequired"
      color="error"
      variant="subtle"
      title="Please log in to access that page."
      icon="i-lucide-triangle-alert"
    />

    <UAlert
      color="neutral"
      variant="subtle"
      title="Invite only"
      description="We're still in development and only allowing invited users for now."
      icon="i-lucide-lock"
    />

    <UAlert
      v-if="orcidNotice"
      :color="orcidNotice.color"
      variant="subtle"
      :title="orcidNotice.title"
      :description="orcidNotice.description"
      icon="i-lucide-circle-alert"
    />

    <AppOrcidButton
      label="Sign in with ORCID"
      :redirect="route.query.redirect"
    />

    <UForm
      :schema="schema"
      :state="state"
      class="flex flex-col gap-5"
      @submit="onSubmit"
    >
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
        <template #hint>
          <NuxtLink
            to="/forgot-password"
            class="text-sm font-medium text-blue-600 hover:underline dark:text-cyan-400"
          >
            Forgot password?
          </NuxtLink>
        </template>

        <UInput
          v-model="state.password"
          :type="showPassword ? 'text' : 'password'"
          size="xl"
          icon="i-lucide-key-round"
          placeholder="••••••••"
          autocomplete="current-password"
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
      </UFormField>

      <UButton
        type="submit"
        size="xl"
        block
        trailing-icon="i-lucide-arrow-right"
        :loading="loading"
        class="mt-2"
      >
        Sign in
      </UButton>
    </UForm>

    <UButton
      v-if="isDev"
      color="neutral"
      variant="outline"
      size="lg"
      block
      icon="i-lucide-ghost"
      :loading="ghostLoading"
      @click="signInAsGhost"
    >
      Sign in as ghost (dev only)
    </UButton>

    <p class="text-dimmed text-center text-xs">
      By signing in, you agree to our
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
