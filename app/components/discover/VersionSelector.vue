<script setup lang="ts">
const props = defineProps({
  collectionIdentifier: {
    required: true,
    type: Number,
  },
  selectedVersionIdentifier: {
    required: true,
    type: Number,
  },
  versions: {
    required: true,
    type: Array as PropType<Version[]>,
  },
});

const emit = defineEmits<{
  copy: [url: string, what: string];
}>();

const { $dayjs } = useNuxtApp();

const PAGE_SIZE = 20;

const pageOf = (id: number) =>
  Math.floor(
    Math.max(
      props.versions.findIndex((version) => version.id === id),
      0,
    ) / PAGE_SIZE,
  ) + 1;

// Open on the version being viewed
const page = ref(pageOf(props.selectedVersionIdentifier));

watch(
  () => props.selectedVersionIdentifier,
  (id) => {
    page.value = pageOf(id);
  },
);

const pageVersions = computed(() =>
  props.versions.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
);

const latestVersionId = computed(() => props.versions[0]?.id);
</script>

<template>
  <div class="flex flex-col gap-6">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="Link to the latest version"
      orientation="horizontal"
      :actions="[
        {
          label: 'Copy link',
          icon: 'i-lucide-copy',
          color: 'neutral',
          variant: 'outline',
          onClick: () =>
            emit('copy', `${SITE_URL}/view/c${collectionIdentifier}`, 'Link'),
        },
      ]"
    >
      <template #description>
        Each version below has its own permanent link. To always point to the
        newest one, use
        <ULink
          :to="`/view/c${collectionIdentifier}`"
          class="font-mono font-medium"
        >
          c{{ collectionIdentifier }}
        </ULink>
        instead.
      </template>
    </UAlert>

    <UCard :ui="{ body: 'p-0 sm:p-0' }">
      <ol>
        <li
          v-for="(version, index) in pageVersions"
          :key="version.id"
          class="relative flex items-center gap-4 px-4 py-4 sm:px-6"
          :class="{
            'bg-(--ui-bg-elevated)/60':
              version.id === selectedVersionIdentifier,
          }"
        >
          <!-- Timeline rail -->
          <div
            class="relative flex w-3 shrink-0 items-center justify-center self-stretch"
          >
            <span
              v-if="index < pageVersions.length - 1"
              class="absolute top-1/2 -bottom-4 w-px bg-(--ui-border)"
            />

            <span
              v-if="index > 0"
              class="absolute -top-4 bottom-1/2 w-px bg-(--ui-border)"
            />

            <span
              class="relative z-10 size-3 rounded-full ring-4 ring-(--ui-bg)"
              :class="
                version.id === selectedVersionIdentifier
                  ? 'bg-(--ui-primary)'
                  : 'bg-(--ui-border-accented)'
              "
            />
          </div>

          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <div class="flex flex-wrap items-center gap-2">
              <NuxtLink
                :to="`/view/v${version.id}`"
                class="font-mono font-semibold text-(--ui-text-highlighted) hover:text-(--ui-primary)"
              >
                {{ version.name }}
              </NuxtLink>

              <UBadge
                v-if="version.id === latestVersionId"
                color="primary"
                variant="subtle"
                size="sm"
              >
                Latest
              </UBadge>

              <UBadge
                v-if="version.id === selectedVersionIdentifier"
                color="neutral"
                variant="outline"
                size="sm"
                icon="i-lucide-eye"
              >
                Viewing
              </UBadge>
            </div>

            <UTooltip
              v-if="version.publishedOn"
              :text="
                $dayjs(version.publishedOn).format('MMMM D, YYYY - h:mm A')
              "
            >
              <time
                class="w-fit text-sm text-(--ui-text-muted)"
                :datetime="convertToStandardDate(version.publishedOn)"
              >
                Published
                {{ $dayjs(version.publishedOn).format("MMM D, YYYY") }} ·
                {{ $dayjs(version.publishedOn).fromNow() }}
              </time>
            </UTooltip>
          </div>

          <div class="flex shrink-0 items-center gap-1">
            <UTooltip text="Copy link to this version">
              <UButton
                color="neutral"
                variant="ghost"
                size="sm"
                icon="i-lucide-copy"
                aria-label="Copy link to this version"
                @click="emit('copy', `${SITE_URL}/view/v${version.id}`, 'Link')"
              />
            </UTooltip>

            <UButton
              v-if="version.id !== selectedVersionIdentifier"
              :to="`/view/v${version.id}`"
              color="neutral"
              variant="outline"
              size="sm"
              trailing-icon="i-lucide-arrow-right"
            >
              View
            </UButton>
          </div>
        </li>
      </ol>
    </UCard>

    <UPagination
      v-if="versions.length > PAGE_SIZE"
      v-model:page="page"
      aria-label="Pages"
      :items-per-page="PAGE_SIZE"
      :total="versions.length"
      class="self-center"
    />
  </div>
</template>
