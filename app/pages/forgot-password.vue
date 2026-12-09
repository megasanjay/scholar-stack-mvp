<script setup lang="ts">
definePageMeta({
  layout: "auth",
});

useSeoMeta({
  title: "Forgot password",
});
</script>

<template>
  <div class="flex flex-col gap-8">
    <div>
      <h2 class="text-3xl font-bold tracking-tight">Forgot your password?</h2>

      <p class="text-muted mt-2">
        Remembered it?
        <NuxtLink
          to="/login"
          class="font-semibold text-blue-600 hover:underline dark:text-cyan-400"
        >
          Back to sign in
        </NuxtLink>
      </p>
    </div>

    <UAlert
      color="neutral"
      variant="subtle"
      title="Self-service reset is not available yet"
      description="We're still in development. Please contact the team that invited you and they will reset your password."
      icon="i-lucide-key-round"
    />

    <UButton
      to="/login"
      size="xl"
      block
      leading-icon="i-lucide-arrow-left"
      color="neutral"
      variant="outline"
    >
      Return to sign in
    </UButton>
  </div>
</template>
