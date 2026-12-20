<script lang="ts" setup>
import { computed, nextTick, ref, watch, type Ref } from "vue";
import {
  Background,
  Controls,
  MiniMap,
  Panel,
  VueFlow,
  setupVueFlow,
  MarkerType,
  type Node,
  type Edge,
} from "@xyflow/vue";
import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";
import RESOURCE_SUB_TYPE_JSON from "@/assets/json/resource-sub-type.json";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";

// v2: useVueFlow() needs a <VueFlow>/<VueFlowProvider> ancestor, so create and provide the store here
const { fitView, getInternalNode } = setupVueFlow();

// Cap the zoom when fitting: small graphs would otherwise be blown up until
// they touch the edges
const FIT_VIEW_OPTIONS = { maxZoom: 1.6, padding: 0.05 };

// The graph can fill the window instead of its slot in the page
const fullscreen = ref(false);

// The viewport changes size, so re-centre the graph in it
watch(fullscreen, async () => {
  await nextTick();
  fitView(FIT_VIEW_OPTIONS);
});

defineShortcuts({
  escape: {
    handler: () => {
      fullscreen.value = false;
    },
    usingInput: true,
  },
});

const { layout } = useFlowLayout(getInternalNode);

const props = defineProps<{
  relations: CatalogRelations;
  resources: ResourceType[];
}>();

/* -------------------------------------------------------------------------- */
/*                              Type presentation                             */
/* -------------------------------------------------------------------------- */

const findType = (type?: string | null) =>
  type
    ? RESOURCE_TYPE_JSON.find(
        (option) => option.value.toLowerCase() === type.toLowerCase(),
      )
    : undefined;

const findSubType = (subType?: string | null) =>
  subType
    ? RESOURCE_SUB_TYPE_JSON.find(
        (option) => option.value.toLowerCase() === subType.toLowerCase(),
      )
    : undefined;

// Types get the colour they have in the rest of the app. Similar types share one
// there, so in the graph only the first of them gets it. The rest take these in
// turn, to keep every type distinct
const SPARE_COLORS = [
  "#dc2626",
  "#16a34a",
  "#2563eb",
  "#c026d3",
  "#ea580c",
  "#0891b2",
  "#78716c",
];

const typeColors = new Map<string, string>();

let spareCount = 0;

const typeColor = (type?: string | null) => {
  if (!type) return "#64748b";

  const key = type.toLowerCase();

  if (!typeColors.has(key)) {
    const shared = outputFamily(type).color.hex;

    typeColors.set(
      key,
      [...typeColors.values()].includes(shared)
        ? SPARE_COLORS[spareCount++ % SPARE_COLORS.length]!
        : shared,
    );
  }

  return typeColors.get(key)!;
};

// The best known types claim their colour first, so that software is never left
// with a spare one because a notebook came before it
const typesInGraph = new Set(
  [...props.resources, ...props.relations.external].map(({ resourceType }) =>
    resourceType?.toLowerCase(),
  ),
);

for (const type of ["dataset", "journalarticle", "software", "model"]) {
  if (typesInGraph.has(type)) typeColor(type);
}

/** Icon, colour and label for a resource type, preferring the subtype's icon */
const typeDisplay = (type?: string | null, subType?: string | null) => {
  const typeMatch = findType(type);
  const subTypeMatch = findSubType(subType);

  return {
    color: typeColor(typeMatch?.value ?? type),
    typeIcon: typeMatch?.icon ?? "lucide:file-question",
    typeName: typeMatch?.label ?? "Other",
    icon: subTypeMatch?.icon ?? typeMatch?.icon ?? "lucide:file-question",
    typeLabel: subTypeMatch?.label ?? typeMatch?.label ?? "Other",
  };
};

const getRelationName = (relationType: string) =>
  RELATION_TYPE_JSON.find((r) => r.value === relationType)?.label ||
  relationType;

/* -------------------------------------------------------------------------- */
/*                               Nodes and edges                              */
/* -------------------------------------------------------------------------- */

const remappedRelations = [
  ...props.relations.internal.map((relation) => ({
    id: relation.id,
    label: relation.type,
    source: relation.sourceId,
    target: relation.targetId,
  })),
  ...props.relations.external.map((relation) => ({
    id: relation.id,
    label: relation.type,
    source: relation.sourceId,
    target: `${relation.targetType}:${relation.target}`,
  })),
];

const nodes = ref([]) as Ref<Node[]>;

nodes.value = props.resources.map((resource) => ({
  id: resource.id,
  data: {
    ...typeDisplay(resource.resourceType, resource.resourceSubType),
    external: false,
    identifier: `${resource.identifierType}:${resource.identifier}`,
    label: resource.title,
    versionLabel: resource.versionLabel,
  },
  position: { x: 0, y: 0 },
  type: "custom",
}));

for (const relation of props.relations.external) {
  const id = `${relation.targetType}:${relation.target}`;

  if (nodes.value.some((node) => node.id === id)) continue;

  const display = typeDisplay(relation.resourceType);

  nodes.value.push({
    id,
    data: {
      ...display,
      external: true,
      identifier: id,
      label: relation.target,
      typeLabel: `${display.typeLabel} · ${relation.targetType}`,
      versionLabel: "",
    },
    position: { x: 0, y: 0 },
    type: "custom",
  });
}

// Edges are coloured by the resource they point to, so lines heading to
// different resources stay apart where they cross or run side by side. These
// differ from the type colours on the nodes so the two are not confused.
const EDGE_PALETTE = [
  "#0ea5e9",
  "#e11d48",
  "#059669",
  "#d97706",
  "#8b5cf6",
  "#0d9488",
  "#c026d3",
  "#65a30d",
  "#f97316",
  "#6366f1",
];

const edgeColors = new Map<string, string>();

const edgeColor = (target: string) => {
  if (!edgeColors.has(target)) {
    edgeColors.set(
      target,
      EDGE_PALETTE[edgeColors.size % EDGE_PALETTE.length]!,
    );
  }

  return edgeColors.get(target)!;
};

const edges = ref<Edge[]>(
  remappedRelations
    // skip relations whose ends are not drawn, which would throw in the layout
    .filter(
      (relation) =>
        nodes.value.some((node) => node.id === relation.source) &&
        nodes.value.some((node) => node.id === relation.target),
    )
    .map((relation) => {
      const color = edgeColor(relation.target);

      return {
        id: relation.id,
        label: getRelationName(relation.label),
        labelBgBorderRadius: 4,
        labelBgPadding: [5, 2] as [number, number],
        labelBgStyle: { fill: "var(--ui-bg)", stroke: color },
        labelStyle: {
          fill: color,
          fontSize: "9px",
          fontWeight: 600,
        },
        markerEnd: {
          color,
          height: 16,
          type: MarkerType.ArrowClosed,
          width: 16,
        },
        source: relation.source,
        style: { stroke: color, strokeWidth: 1.5 },
        target: relation.target,
        type: "smoothstep",
      };
    }),
);

// Hovering a resource fades every edge that does not touch it
const hoveredNodeId = ref<string | null>(null);

watch(hoveredNodeId, (id) => {
  edges.value = edges.value.map((edge) => ({
    ...edge,
    class:
      id && edge.source !== id && edge.target !== id
        ? "relation-edge-faded"
        : undefined,
    zIndex: id && (edge.source === id || edge.target === id) ? 1 : 0,
  }));
});

/* -------------------------------------------------------------------------- */
/*                                   Layout                                   */
/* -------------------------------------------------------------------------- */

const GRID_GAP = 24;

// Width to height ratio of the graph's viewport, roughly (it is 70vh tall and
// as wide as the page); used to judge which layout direction fits it better
const VIEWPORT_ASPECT = 1.8;

// Only resources with relations go through the graph layout: dagre would put
// every unlinked resource in its top rank, stretching them into one long row
const linkedIds = new Set(
  edges.value.flatMap((edge) => [edge.source, edge.target]),
);

const allNodes = nodes.value;

const unlinkedNodes = allNodes.filter((node) => !linkedIds.has(node.id));

/** Lays the linked resources out in a direction, the unlinked ones in a grid under them */
const buildLayout = (direction: FlowLayoutDirection) => {
  const linkedNodes: Node[] =
    edges.value.length > 0
      ? layout(
          allNodes.filter((node) => linkedIds.has(node.id)),
          edges.value,
          direction,
        )
      : [];

  const bounds = linkedNodes.reduce(
    (box, node) => ({
      maxX: Math.max(box.maxX, node.position.x + NODE_WIDTH),
      maxY: Math.max(box.maxY, node.position.y + NODE_HEIGHT),
      minX: Math.min(box.minX, node.position.x),
    }),
    { maxX: 0, maxY: 0, minX: linkedNodes.length > 0 ? Infinity : 0 },
  );

  // Unlinked resources sit in a grid under the graph, about as wide as the graph
  const columns = Math.min(
    Math.max(
      Math.floor(
        (bounds.maxX - bounds.minX + GRID_GAP) / (NODE_WIDTH + GRID_GAP),
      ),
      3,
    ),
    5,
    Math.max(unlinkedNodes.length, 1),
  );

  const gridTop = linkedNodes.length > 0 ? bounds.maxY + 100 : 0;

  const unlinkedGrid: Node[] = unlinkedNodes.map((node, index) => ({
    ...node,
    position: {
      x: bounds.minX + (index % columns) * (NODE_WIDTH + GRID_GAP),
      y: gridTop + Math.floor(index / columns) * (NODE_HEIGHT + GRID_GAP),
    },
  }));

  const positioned = [...linkedNodes, ...unlinkedGrid];

  const width =
    Math.max(...positioned.map((node) => node.position.x + NODE_WIDTH)) -
    Math.min(...positioned.map((node) => node.position.x));
  const height =
    Math.max(...positioned.map((node) => node.position.y + NODE_HEIGHT)) -
    Math.min(...positioned.map((node) => node.position.y));

  // How far the viewport has to zoom out to fit it, as the height it fills
  const fitSize = Math.max(width / VIEWPORT_ASPECT, height);

  return { fitSize, nodes: positioned };
};

if (allNodes.length > 0) {
  // Many resources linked to one hub share a rank, which top to bottom is a
  // single row of wide nodes; left to right stacks them, so use whichever
  // direction needs less zooming out to fit the viewport
  const topToBottom = buildLayout("TB");
  const leftToRight = buildLayout("LR");

  // Prefer top to bottom unless left to right is clearly more compact
  if (leftToRight.fitSize < topToBottom.fitSize * 0.8) {
    nodes.value = leftToRight.nodes;
  } else {
    nodes.value = topToBottom.nodes;
  }
}

// One legend entry per resource type in the graph
const legend = computed(() => {
  const entries = new Map<
    string,
    { color: string; icon: string; label: string }
  >();

  for (const node of nodes.value) {
    if (node.type !== "custom") continue;

    const { color, typeIcon, typeName } = node.data as Record<string, string>;

    if (typeName && !entries.has(typeName)) {
      entries.set(typeName, {
        color: color!,
        icon: typeIcon!,
        label: typeName,
      });
    }
  }

  return [...entries.values()];
});

const miniMapNodeColor = (node: Node) =>
  (node.data?.color as string | undefined) ?? "#94a3b8";
</script>

<template>
  <ClientOnly>
    <div>
      <div
        v-if="nodes.length > 0"
        :class="
          fullscreen
            ? 'bg-default fixed inset-0 z-50'
            : 'relative h-[70vh] min-h-[480px]'
        "
        role="application"
        aria-label="Relations Graph"
      >
        <VueFlow
          v-model:nodes="nodes"
          v-model:edges="edges"
          fit-view
          :fit-view-options="FIT_VIEW_OPTIONS"
          :nodes-connectable="false"
          :min-zoom="0.1"
          :max-zoom="2"
          aria-roledescription="interactive node graph"
          @node-mouse-enter="hoveredNodeId = $event.node.id"
          @node-mouse-leave="hoveredNodeId = null"
        >
          <Background
            color="var(--ui-border-accented)"
            :gap="20"
            :size="1"
            class="bg-(--ui-bg-muted)"
          />

          <MiniMap
            :node-color="miniMapNodeColor"
            :node-border-radius="4"
            mask-color="color-mix(in srgb, var(--ui-bg-elevated) 70%, transparent)"
            class="overflow-hidden rounded-md border border-(--ui-border)"
            pannable
            zoomable
          />

          <Controls :fit-view-options="FIT_VIEW_OPTIONS" />

          <Panel
            v-if="legend.length > 1"
            position="top-left"
            class="bg-default flex max-w-[60%] flex-wrap gap-x-3 gap-y-1 rounded-md border border-(--ui-border) px-2.5 py-1.5"
          >
            <span
              v-for="entry in legend"
              :key="entry.label"
              class="flex items-center gap-1 text-[10px] text-(--ui-text-muted)"
            >
              <UIcon
                :name="entry.icon"
                class="size-3"
                :style="{ color: entry.color }"
              />
              {{ entry.label }}
            </span>
          </Panel>

          <Panel position="top-right">
            <UButton
              :icon="fullscreen ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'"
              :label="fullscreen ? 'Exit full screen' : 'Full screen'"
              size="sm"
              color="neutral"
              variant="outline"
              class="bg-default"
              @click="fullscreen = !fullscreen"
            />
          </Panel>

          <template #node-custom="nodeProps">
            <!-- Ensure custom nodes are accessible -->
            <FlowCustomNode
              v-bind="{
                ...nodeProps,
                color: nodeProps.data.color as string,
                external: Boolean(nodeProps.data.external),
                icon: nodeProps.data.icon as string,
                identifier: (nodeProps.data.identifier as string) || '',
                label: (nodeProps.data.label as string) || '',
                typeLabel: (nodeProps.data.typeLabel as string) || '',
                versionLabel: (nodeProps.data.versionLabel as string) || '',
              }"
            />
          </template>

          <template #edge-custom="edgeProps">
            <!-- Ensure custom edges are accessible -->
            <FlowCustomEdge v-bind="edgeProps" />
          </template>
        </VueFlow>
      </div>

      <div v-else class="p-6 text-sm text-(--ui-text-muted)">
        No relations found
      </div>
    </div>
  </ClientOnly>
</template>

<style scoped>
:deep(.relation-edge-faded) {
  opacity: 0.35;
  transition: opacity 150ms;
}
</style>
