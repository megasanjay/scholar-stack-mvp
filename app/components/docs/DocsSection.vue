<script setup lang="ts">
defineProps<{
  id: string;
  icon: string;
  title: string;
}>();
</script>

<template>
  <!-- The margin clears the header, and on small screens the section menu -->
  <section
    :id="id"
    :aria-labelledby="`${id}-title`"
    class="scroll-mt-32 lg:scroll-mt-24"
  >
    <div class="group mb-5 flex items-center gap-3">
      <div
        class="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-[25%]"
      >
        <UIcon :name="icon" class="size-5" />
      </div>

      <h2
        :id="`${id}-title`"
        class="text-highlighted text-2xl font-bold tracking-tight sm:text-3xl"
      >
        {{ title }}
      </h2>

      <NuxtLink
        :to="`#${id}`"
        :aria-label="`Link to ${title}`"
        class="text-dimmed hover:text-highlighted flex opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
      >
        <UIcon name="i-lucide-link" class="size-5" />
      </NuxtLink>
    </div>

    <div class="space-y-5">
      <slot />
    </div>
  </section>
</template>
