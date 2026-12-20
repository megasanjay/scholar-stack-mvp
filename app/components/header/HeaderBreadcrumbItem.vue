<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

const props = withDefaults(
  defineProps<{
    to: string;
    avatarSeed?: string | number;
    imageUrl?: string;
    title?: string;
    items?: DropdownMenuItem[][];
    currentId?: string | number;
    loading?: boolean;
    current?: boolean;
    switchLabel?: string;
  }>(),
  {
    avatarSeed: undefined,
    imageUrl: "",
    title: "",
    items: () => [],
    currentId: undefined,
    loading: false,
    current: false,
    switchLabel: "Switch",
  },
);

const hasMenu = computed(() => props.items.some((group) => group.length));
</script>

<template>
  <!-- Phones have no room for the parents' names and menus, only their pictures -->
  <div
    class="flex min-w-0 items-center"
    :class="{ 'max-sm:shrink-0': !current }"
  >
    <!-- Separator -->
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.25"
      stroke-linecap="round"
      class="text-dimmed size-5 shrink-0 opacity-60 select-none"
      aria-hidden="true"
    >
      <path d="M16.5 3.5 7.5 20.5" />
    </svg>

    <USkeleton v-if="loading" class="mx-1.5 h-6 w-32 rounded-md" />

    <div
      v-else
      class="group hover:bg-elevated/70 flex min-w-0 items-center rounded-lg transition-colors"
    >
      <UTooltip
        :text="title"
        :disabled="!title"
        :delay-duration="600"
        :content="{ side: 'bottom' }"
      >
        <NuxtLink
          :to="to"
          :aria-current="current ? 'page' : undefined"
          class="focus-visible:ring-primary flex min-w-0 items-center gap-2 rounded-lg py-1 pr-1 pl-1.5 outline-none focus-visible:ring-2"
        >
          <UAvatar
            alt=""
            :src="entityAvatarUrl(avatarSeed, imageUrl)"
            size="2xs"
            class="shrink-0 rounded-[25%] bg-transparent"
          />

          <slot>
            <span
              class="max-w-28 truncate text-sm transition-colors sm:max-w-52"
              :class="
                current
                  ? 'text-highlighted font-semibold'
                  : 'text-muted group-hover:text-default font-medium max-sm:sr-only'
              "
            >
              {{ title }}
            </span>
          </slot>
        </NuxtLink>
      </UTooltip>

      <UDropdownMenu
        v-if="hasMenu"
        :items="items"
        :content="{ align: 'start', sideOffset: 6 }"
        :ui="{
          content: 'w-72 max-h-96 p-1 rounded-xl shadow-lg',
          group: 'p-0 py-1 first:pt-0 last:pb-0',
          label:
            'px-2 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-dimmed',
          separator: 'my-0',
          item: 'rounded-lg px-2 py-1.5 gap-2.5',
          itemLeadingAvatar: 'rounded-[25%] bg-transparent',
          itemLeadingIcon: 'text-dimmed group-data-highlighted:text-default',
          itemLabel: 'truncate',
        }"
      >
        <UButton
          icon="i-lucide-chevrons-up-down"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          class="text-dimmed hover:text-default data-[state=open]:text-default data-[state=open]:bg-elevated mr-0.5 size-6 shrink-0 justify-center rounded-md p-0 hover:bg-transparent"
          :ui="{ leadingIcon: 'size-3.5' }"
          :class="{ 'max-sm:hidden': !current }"
          :aria-label="switchLabel"
        />

        <template #item-trailing="{ item }">
          <UIcon
            v-if="currentId !== undefined && item.id === currentId"
            name="i-lucide-check"
            class="text-primary size-4"
          />
        </template>
      </UDropdownMenu>
    </div>
  </div>
</template>
