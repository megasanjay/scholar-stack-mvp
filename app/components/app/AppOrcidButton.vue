<script setup lang="ts">
const props = defineProps<{
  label?: string;
  // The ?redirect= the login page was given, to come back to after ORCID
  redirect?: unknown;
}>();

const href = computed(() =>
  typeof props.redirect === "string"
    ? `/api/auth/orcid?redirect=${encodeURIComponent(props.redirect)}`
    : "/api/auth/orcid",
);

// Hidden when ORCID isn't set up on this server
const { data: providers } = await useFetch("/api/auth/providers", {
  key: "auth-providers",
});
</script>

<template>
  <div v-if="providers?.orcid" class="flex flex-col gap-5">
    <!-- A full page load, not a client-side navigation: the route redirects
         to ORCID -->
    <UButton
      :to="href"
      external
      size="xl"
      block
      color="neutral"
      variant="outline"
      icon="i-simple-icons-orcid"
      :ui="{ leadingIcon: 'text-[#A6CE39]' }"
    >
      {{ label ?? "Continue with ORCID" }}
    </UButton>

    <USeparator label="or" />
  </div>
</template>
