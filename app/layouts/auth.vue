<script setup lang="ts">
const features = [
  {
    description:
      "Group articles, books, data, code and links into versioned collections.",
    icon: "i-lucide-layers",
    title: "Gather your work",
  },
  {
    description:
      "Map how your outputs connect with interactive relation graphs.",
    icon: "i-lucide-network",
    title: "Link everything together",
  },
  {
    description: "Publish citable collections and share them with your team.",
    icon: "i-lucide-share-2",
    title: "Share with confidence",
  },
];
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-2">
    <!-- Brand panel -->
    <aside
      class="relative hidden overflow-hidden bg-zinc-950 p-12 text-white lg:flex lg:flex-col lg:justify-between"
    >
      <div class="brand-glow pointer-events-none absolute inset-0" />

      <div class="brand-grid pointer-events-none absolute inset-0" />

      <NuxtLink to="/" class="relative flex items-center gap-3">
        <img src="/logo/logoicon.svg" alt="" class="size-9" />

        <span class="text-xl font-bold tracking-tight">{{ APP_NAME }}</span>
      </NuxtLink>

      <div class="relative max-w-md">
        <!-- The page has the h1: this panel is hidden on small screens -->
        <p class="text-4xl leading-tight font-bold tracking-tight">
          Everything behind your work,
          <span
            class="bg-gradient-to-r from-cyan-300 to-blue-500 bg-clip-text text-transparent"
          >
            connected.
          </span>
        </p>

        <p class="mt-4 text-lg text-zinc-400">
          One page for the sources, data and people that made it possible.
        </p>

        <ul class="mt-10 space-y-6">
          <li
            v-for="feature in features"
            :key="feature.title"
            class="flex gap-4"
          >
            <div
              class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10"
            >
              <UIcon :name="feature.icon" class="size-5 text-cyan-300" />
            </div>

            <div>
              <p class="font-semibold">{{ feature.title }}</p>

              <p class="text-sm text-zinc-400">{{ feature.description }}</p>
            </div>
          </li>
        </ul>
      </div>

      <p class="relative text-sm text-zinc-400">
        &copy; {{ new Date().getFullYear() }} {{ APP_NAME }}
      </p>
    </aside>

    <!-- Form panel -->
    <main
      id="main-content"
      tabindex="-1"
      class="relative flex flex-col bg-white outline-none dark:bg-zinc-950"
    >
      <div class="flex items-center justify-between p-4 sm:p-6">
        <NuxtLink to="/" class="flex items-center gap-2 lg:invisible">
          <img src="/logo/logoicon.svg" alt="" class="size-7" />

          <span class="text-lg font-bold">{{ APP_NAME }}</span>
        </NuxtLink>

        <div class="flex items-center gap-2">
          <UButton
            icon="i-lucide-house"
            label="Home"
            to="/"
            color="neutral"
            variant="ghost"
            size="md"
          />

          <UColorModeButton />
        </div>
      </div>

      <div class="flex flex-1 items-center justify-center px-4 pb-16 sm:px-6">
        <div class="w-full max-w-sm">
          <slot />
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.brand-glow {
  background:
    radial-gradient(
      60% 50% at 20% 100%,
      rgb(52 141 252 / 0.35) 0%,
      transparent 100%
    ),
    radial-gradient(
      50% 40% at 90% 10%,
      rgb(21 227 255 / 0.18) 0%,
      transparent 100%
    );
}

.brand-grid {
  background-size: 48px 48px;
  background-image:
    linear-gradient(to right, rgb(255 255 255 / 0.04) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(255 255 255 / 0.04) 1px, transparent 1px);
  mask-image: radial-gradient(70% 60% at 50% 50%, black, transparent);
}
</style>
