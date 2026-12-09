<script lang="ts" setup>
import { nextTick, ref, watch, type Ref } from "vue";
import {
  Background,
  Controls,
  MiniMap,
  Panel,
  VueFlow,
  setupVueFlow,
  type Node,
  type Edge,
} from "@xyflow/vue";
import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";

// v2: useVueFlow() needs a <VueFlow>/<VueFlowProvider> ancestor, so create and provide the store here
const { addEdges, fitView, getInternalNode, onConnect } = setupVueFlow();

// The graph can fill the window instead of its slot in the page
const fullscreen = ref(false);

// The viewport changes size, so re-centre the graph in it
watch(fullscreen, async () => {
  await nextTick();
  fitView();
});

defineShortcuts({
  escape: {
    handler: () => {
      fullscreen.value = false;
    },
    usingInput: true,
  },
});

const { layout, previousDirection } = useFlowLayout(getInternalNode);

const props = defineProps<{
  relations: CatalogRelations;
  resources: ResourceType[];
}>();

const remappedRelations = [];
const relationTypeOptions = RELATION_TYPE_JSON;

for (const relation of props.relations.internal) {
  remappedRelations.push({
    id: relation.id,
    internal: true,
    label: relation.type,
    source: relation.sourceId,
    target: relation.targetId,
  });
}

for (const relation of props.relations.external) {
  remappedRelations.push({
    id: relation.id,
    internal: false,
    label: relation.type,
    source: relation.sourceId,
    target: `${relation.targetType}:${relation.target}`,
  });
}

const nodes = ref([]) as Ref<Node[]>;

nodes.value = props.resources.map((resource) => {
  return {
    id: resource.id,
    data: {
      identifier: `${resource.identifierType}:${resource.identifier}`,
      label: resource.title,
      versionLabel: resource.versionLabel,
    },
    position: { x: 0, y: 0 },
    type: "custom",
  };
});

for (const relation of remappedRelations) {
  // check if relation.source is in nodes
  // const sourceNode = nodes.value.find(
  //   (node: any) => node.id === relation.source,
  // );

  // console.log(relation.source, sourceNode);

  // if (!sourceNode) {
  //   nodes.value.push({
  //     id: relation.source,
  //     data: {
  //       label: relation.internal
  //         ? props.resources.find(
  //             (resource: any) => resource.id === relation.source,
  //           )?.title
  //         : relation.source,
  //     },
  //     position: { x: 0, y: 0 },
  //     type: "custom",
  //   });
  // }

  // check if relation.target is in nodes
  const targetNode = nodes.value.find(
    (node: any) => node.id === relation.target,
  );

  if (!targetNode) {
    nodes.value.push({
      id: relation.target,
      data: {
        label: relation.internal
          ? props.resources.find(
              (resource: any) => resource.id === relation.target,
            )?.title
          : relation.target,
      },
      position: { x: 0, y: 0 },
      type: "custom",
    });
  }
}

const getRelationName = (relationType: string) => {
  const relation = relationTypeOptions.find((r) => r.value === relationType);

  return relation?.label || relationType;
};

const edges = ref<Edge[]>([]);

for (const relation of remappedRelations) {
  edges.value.push({
    id: relation.id,
    animated: true,
    label: getRelationName(relation.label),
    source: relation.source,
    target: relation.target,
  });
}

if (nodes.value.length > 0) {
  nodes.value = layout(nodes.value, edges.value, previousDirection.value);
}
// edges.value = shuffle(nodes.value);

// const nodes = ref<Node[]>([
//   // Ensure each node has a unique, descriptive label for screen readers
//   { id: "1", label: "Start Node", position: { x: 250, y: 5 }, type: "input" },
//   {
//     id: "2",
//     label: "Intermediate Node",
//     position: { x: 100, y: 100 },
//     type: "output",
//   },
//   { id: "3", label: "End Node", position: { x: 400, y: 100 }, type: "custom" },
// ]);

// const edges = ref<Edge[]>([
//   // Use descriptive labels for edges where possible
//   {
//     id: "e1-2",
//     label: "Start to Intermediate",
//     source: "1",
//     target: "2",
//     type: "custom",
//   },
//   {
//     id: "e1-3",
//     animated: true,
//     label: "Start to End",
//     source: "1",
//     target: "3",
//   },
// ]);

onConnect((params) => {
  addEdges([params]);
});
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
        <!-- <pre>{{ resources }}</pre> -->

        <VueFlow
          v-model:nodes="nodes"
          v-model:edges="edges"
          fit-view
          aria-roledescription="interactive node graph"
        >
          <Background color="#aaa" :gap="15" />

          <MiniMap />

          <Controls />

          <Panel position="top-right">
            <UButton
              :icon="fullscreen ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'"
              :label="fullscreen ? 'Exit full screen' : 'Full screen'"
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
                versionLabel: nodeProps.data.versionLabel || '',
                identifier: nodeProps.data.identifier || '',
                label: nodeProps.data.label || '', // Provide a default empty string for label if undefined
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
