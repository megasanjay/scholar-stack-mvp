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

// A rank with at least this many nodes is staggered
const STAGGER_MIN_RANK_SIZE = 4;

/**
 * Offsets, along the flow direction, that stagger crowded ranks: every other
 * node in the rank steps forward, so the edges leaving neighbouring nodes have
 * their bends and labels at different depths instead of in one line. Every
 * rank after a staggered one moves forward by the same step to make room.
 */
function staggerRanks(
  ids: string[],
  getNode: (id: string) => {
    height: number;
    width: number;
    x: number;
    y: number;
  },
  isHorizontal: boolean,
) {
  // a rank is the set of nodes at the same depth along the flow direction
  const ranks = new Map<number, string[]>();

  for (const id of ids) {
    const node = getNode(id);
    const depth = Math.round(isHorizontal ? node.x : node.y);

    ranks.set(depth, [...(ranks.get(depth) ?? []), id]);
  }

  const shifts = new Map<string, number>();
  let carried = 0;

  for (const depth of [...ranks.keys()].sort((a, b) => a - b)) {
    const rank = ranks.get(depth)!;

    // across the flow, so neighbours alternate
    rank.sort((a, b) =>
      isHorizontal ? getNode(a).y - getNode(b).y : getNode(a).x - getNode(b).x,
    );

    const staggered = rank.length >= STAGGER_MIN_RANK_SIZE;

    // step by about half a node along the flow, enough to separate the labels
    const step = staggered
      ? Math.max(
          ...rank.map((id) =>
            isHorizontal ? getNode(id).width / 2 : getNode(id).height + 16,
          ),
        )
      : 0;

    rank.forEach((id, index) => {
      shifts.set(id, carried + (index % 2 === 1 ? step : 0));
    });

    carried += step;
  }

  return shifts;
}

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

    const shifts = staggerRanks(
      nodes.map((node) => node.id),
      (id) => dagreGraph.node(id),
      isHorizontal,
    );

    // set nodes with updated positions
    return nodes.map((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      const shift = shifts.get(node.id) ?? 0;

      // dagre gives the node's centre; the flow positions nodes by their top-left corner
      return {
        ...node,
        position: {
          x:
            nodeWithPosition.x -
            nodeWithPosition.width / 2 +
            (isHorizontal ? shift : 0),
          y:
            nodeWithPosition.y -
            nodeWithPosition.height / 2 +
            (isHorizontal ? 0 : shift),
        },
        sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
        targetPosition: isHorizontal ? Position.Left : Position.Top,
      };
    });
  }

  return { graph, layout, previousDirection };
}
