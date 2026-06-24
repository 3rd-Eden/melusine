/**
 * @typedef {import('./types.js').Edge} Edge
 * @typedef {import('./types.js').JourneyGraph} JourneyGraph
 */
/**
 * Enumerate all start-to-terminal graph paths in deterministic source order.
 *
 * @param {JourneyGraph} graph Validated acyclic graph.
 * @returns {string[][]}
 */
export function enumeratePaths(graph: JourneyGraph): string[][];
/**
 * Select the outgoing decision branch for a normalized scorer result.
 *
 * `yes` and `no` labels are preferred. If the expected label is absent, source
 * order keeps branch selection deterministic.
 *
 * @param {Edge[]} edges Outgoing decision edges in source order.
 * @param {boolean} pass Decision scorer pass value.
 * @returns {Edge | undefined}
 */
export function selectDecisionEdge(edges: Edge[], pass: boolean): Edge | undefined;
export type Edge = import("./types.js").Edge;
export type JourneyGraph = import("./types.js").JourneyGraph;
