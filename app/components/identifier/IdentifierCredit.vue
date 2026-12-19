<template>
  <div
    class="border-default bg-elevated/50 flex flex-col gap-4 rounded-xl border p-5 text-left sm:flex-row sm:items-center"
  >
    <div
      class="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-[25%]"
    >
      <UIcon name="i-lucide-heart-handshake" class="size-6" />
    </div>

    <div class="min-w-0 flex-1">
      <p class="text-highlighted font-semibold">
        Made possible by identifiers.org
      </p>

      <p class="text-muted mt-1 text-sm">
        These identifier types come from the identifiers.org registry, run by
        EMBL-EBI. It also tells us where identifiers lead, so links can take you
        to the right place. Supporting this many repositories wouldn't be
        possible without it.
      </p>
    </div>

    <UButton
      label="Visit identifiers.org"
      to="https://identifiers.org"
      target="_blank"
      color="neutral"
      variant="outline"
      trailing-icon="i-lucide-arrow-up-right"
      class="shrink-0 self-start sm:self-center"
    />
  </div>
</template>
