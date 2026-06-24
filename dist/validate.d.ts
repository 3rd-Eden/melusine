/**
 * @typedef {import('./types.js').JourneyGraph} JourneyGraph
 * @typedef {import('./types.js').Diagnostic} Diagnostic
 * @typedef {import('./types.js').Node} Node
 * @typedef {import('./types.js').Edge} Edge
 */
/**
 * Validate the structural rules that are independent of any target.
 *
 * @param {JourneyGraph} graph Parsed graph to validate. `graph.start` is updated
 * when the unique start terminal can be identified.
 * @returns {Diagnostic[]} Structural diagnostics in deterministic order.
 */
export function validate(graph: JourneyGraph): Diagnostic[];
/**
 * @param {JourneyGraph} graph
 * @returns {Map<string, Edge[]>}
 */
export function incomingByNode(graph: JourneyGraph): Map<string, Edge[]>;
/**
 * @param {JourneyGraph} graph
 * @returns {Map<string, Edge[]>}
 */
export function outgoingByNode(graph: JourneyGraph): Map<string, Edge[]>;
export type JourneyGraph = import("./types.js").JourneyGraph;
export type Diagnostic = import("./types.js").Diagnostic;
export type Node = import("./types.js").Node;
export type Edge = import("./types.js").Edge;
