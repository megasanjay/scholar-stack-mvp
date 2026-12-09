import dagre from "@dagrejs/dagre";
import {
  Position,
  type Edge,
  type Node,
  type VueFlowInstance,
} from "@xyflow/vue";
import { ref } from "vue";

// Size of FlowCustomNode before it is measured (it is a fixed 220px wide)
export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 52;

/** TB lays the graph out top to bottom, LR left to right */
export type FlowLayoutDirection = "TB" | "LR";

/**
 * Composable to run the layout algorithm on the graph.
 * It uses the `dagre` library to calculate the layout of the nodes and edges.
 *
 * Takes `getInternalNode` from the flow instance (`setupVueFlow()` / `useVueFlow()`)
 * because `useVueFlow()` only works below a `<VueFlow>` or `<VueFlowProvider>`.
 */
export function useFlowLayout(
  getInternalNode: VueFlowInstance["getInternalNode"],
) {
  const graph = ref(new dagre.graphlib.Graph());

  const previousDirection = ref<FlowLayoutDirection>("TB");

  // sourcery skip: avoid-function-declarations-in-blocks
  function layout<T extends Node>(
    nodes: T[],
    edges: Edge[],
    direction: FlowLayoutDirection,
  ): T[] {
    // we create a new graph instance, in case some nodes/edges were removed, otherwise dagre would act as if they were still there
    const dagreGraph = new dagre.graphlib.Graph();

    graph.value = dagreGraph;

    dagreGraph.setDefaultEdgeLabel(() => ({}));

    const isHorizontal = direction === "LR";

    dagreGraph.setGraph({
      compound: true,
      edgesep: 30,
      nodesep: 40,
      rankdir: direction,
      ranksep: 90,
    });

    previousDirection.value = direction;

    for (const node of nodes) {
      // measured width+height live on the internal node (`InternalNode` type)
      const internalNode = getInternalNode(node.id);

      dagreGraph.setNode(node.id, {
        height: internalNode?.measured.height || NODE_HEIGHT,
        width: internalNode?.measured.width || NODE_WIDTH,
      });
    }

    for (const edge of edges) {
      dagreGraph.setEdge(edge.source, edge.target);
    }

    dagre.layout(dagreGraph);

    // dagreGraph.nodes().forEach(function (v) {
    //   console.log("Node " + v + ": " + JSON.stringify(dagreGraph.node(v)));
    // });

    // set nodes with updated positions
    return nodes.map((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);

      // dagre gives the node's centre; the flow positions nodes by their top-left corner
      return {
        ...node,
        position: {
          x: nodeWithPosition.x - nodeWithPosition.width / 2,
          y: nodeWithPosition.y - nodeWithPosition.height / 2,
        },
        sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
        targetPosition: isHorizontal ? Position.Left : Position.Top,
      };
    });
  }

  return { graph, layout, previousDirection };
}
