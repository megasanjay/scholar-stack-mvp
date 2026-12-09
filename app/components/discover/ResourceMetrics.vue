<script setup lang="ts">
defineProps({
  clicks: {
    default: 0,
    required: true,
    type: Number,
  },
  resourceType: { required: true, type: String },
});

const generateRandomNumber = (min: number, max: number) => {
  return displayAbbreviatedNumber(
    Math.floor(Math.random() * (max - min + 1) + min),
  );
};
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5">
    <UBadge
      v-if="
        resourceType === 'dataset' ||
        resourceType === 'journalArticle' ||
        resourceType === 'software'
      "
      color="neutral"
      variant="soft"
      size="sm"
      icon="ic:baseline-bookmark"
    >
      Cited {{ generateRandomNumber(3, 13) }} times
    </UBadge>

    <UBadge
      v-if="resourceType === 'dataset' || resourceType === 'software'"
      color="neutral"
      variant="soft"
      size="sm"
      icon="ph:download-fill"
    >
      Downloaded {{ generateRandomNumber(69, 420) }} times
    </UBadge>

    <UBadge
      v-if="resourceType === 'software'"
      color="neutral"
      variant="soft"
      size="sm"
      icon="ph:star-fill"
    >
      Has {{ generateRandomNumber(2, 23) }} stars
    </UBadge>

    <UBadge
      v-if="
        resourceType === 'poster' || resourceType === 'conferencePresentation'
      "
      color="neutral"
      variant="soft"
      size="sm"
      icon="solar:eye-bold"
    >
      Viewed {{ generateRandomNumber(20, 45) }} times
    </UBadge>

    <UBadge
      v-if="resourceType === 'other' || resourceType === 'webPage'"
      color="neutral"
      variant="soft"
      size="sm"
      icon="tabler:click"
    >
      <!-- {{ clicks }} -->
      {{ generateRandomNumber(545, 15234) }}
      clicks
    </UBadge>

    <UBadge
      v-if="resourceType === 'person'"
      color="neutral"
      variant="soft"
      size="sm"
      icon="mingcute:paper-line"
    >
      Has {{ generateRandomNumber(2, 15) }} works
    </UBadge>
  </div>
</template>
