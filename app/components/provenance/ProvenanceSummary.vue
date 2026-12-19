<script setup lang="ts">
defineProps<{
  provenance: VersionProvenance;
  /** Nobody has approved it yet */
  draft?: boolean;
}>();
</script>

<template>
  <ul class="flex flex-col gap-3 text-sm">
    <li
      v-for="agent in provenance.agents"
      :key="`${agent.actedForId} ${agent.name}`"
      class="flex items-start gap-2.5"
    >
      <UIcon name="i-lucide-bot" class="mt-0.5 size-4 shrink-0" />

      <span class="min-w-0">
        {{ describeAgentChanges(agent) }} by the software agent
        <span class="font-medium break-words">{{ agent.name }}</span>
        {{ agent.actedForName ? `acting for ${agent.actedForName}` : "" }}

        <span class="block text-xs text-(--ui-text-dimmed)">
          {{ agentChangeDates(agent) }}
        </span>
      </span>
    </li>

    <li v-if="!provenance.agents.length" class="flex items-start gap-2.5">
      <UIcon name="i-lucide-bot-off" class="mt-0.5 size-4 shrink-0" />
      No agent changes in this version
    </li>

    <li class="flex items-start gap-2.5">
      <UIcon name="i-lucide-library" class="mt-0.5 size-4 shrink-0" />

      <span>
        {{ provenance.agentResourceIds.length }} of
        {{ provenance.resourceCount }} resources were added by agents

        <span class="block text-xs text-(--ui-text-dimmed)">
          Including those carried over from earlier versions
        </span>
      </span>
    </li>

    <li v-if="!draft" class="flex items-start gap-2.5">
      <UIcon name="i-lucide-user-check" class="mt-0.5 size-4 shrink-0" />

      <span class="min-w-0">
        Approved by
        <span class="font-medium break-words">{{ provenance.approvedBy }}</span>
      </span>
    </li>
  </ul>
</template>
