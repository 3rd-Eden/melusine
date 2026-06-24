// @ts-check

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
export function validate(graph) {
  /** @type {Diagnostic[]} */
  const diagnostics = [];
  graph.start = '';

  for (const edge of graph.edges) {
    if (!graph.nodes.has(edge.from)) {
      diagnostics.push({
        severity: 'error',
        code: 'JOURNEY_UNKNOWN_NODE',
        message: `edge references unknown source node '${edge.from}'`,
        node: edge.from,
      });
    }
    if (!graph.nodes.has(edge.to)) {
      diagnostics.push({
        severity: 'error',
        code: 'JOURNEY_UNKNOWN_NODE',
        message: `edge references unknown destination node '${edge.to}'`,
        node: edge.to,
      });
    }
  }

  const incoming = incomingByNode(graph);
  const outgoing = outgoingByNode(graph);
  const zeroIncoming = [...graph.nodes.values()].filter((node) => (incoming.get(node.id) ?? []).length === 0);
  const terminalStarts = zeroIncoming.filter((node) => node.kind === 'terminal');

  if (terminalStarts.length === 1 && zeroIncoming.length === 1) {
    graph.start = terminalStarts[0].id;
  } else if (zeroIncoming.length === 0 || terminalStarts.length === 0) {
    diagnostics.push({
      severity: 'error',
      code: 'JOURNEY_NO_START',
      message: 'journey must have exactly one zero-incoming terminal start',
    });
  } else {
    diagnostics.push({
      severity: 'error',
      code: 'JOURNEY_MULTIPLE_STARTS',
      message: `journey has multiple zero-incoming start candidates: ${zeroIncoming.map((node) => node.id).join(', ')}`,
    });
  }

  for (const node of graph.nodes.values()) {
    const incomingEdges = incoming.get(node.id) ?? [];
    if (incomingEdges.length > 1) {
      diagnostics.push({
        severity: 'error',
        code: 'JOURNEY_MERGE_UNSUPPORTED',
        message: `node '${node.id}' has multiple incoming edges; merges are not supported in v1`,
        node: node.id,
      });
    }
  }

  for (const node of graph.nodes.values()) {
    const outgoingEdges = outgoing.get(node.id) ?? [];
    if (outgoingEdges.length > 1 && node.kind !== 'decision') {
      diagnostics.push({
        severity: 'error',
        code: 'JOURNEY_BRANCH_SHAPE',
        message: `node '${node.id}' has multiple outgoing edges but is not a decision`,
        node: node.id,
      });
    }
    if (node.kind === 'decision') {
      for (const edge of outgoingEdges) {
        if (!edge.label) {
          diagnostics.push({
            severity: 'error',
            code: 'JOURNEY_UNLABELED_BRANCH',
            message: `decision node '${node.id}' has an unlabeled outgoing edge`,
            node: node.id,
          });
        }
      }
    }
  }

  if (hasCycle(graph)) {
    diagnostics.push({
      severity: 'error',
      code: 'JOURNEY_CYCLE',
      message: 'journey graph must be acyclic',
    });
  }

  return diagnostics;
}

/**
 * @param {JourneyGraph} graph
 * @returns {Map<string, Edge[]>}
 */
export function incomingByNode(graph) {
  /** @type {Map<string, Edge[]>} */
  const incoming = new Map();
  for (const id of graph.nodes.keys()) incoming.set(id, []);
  for (const edge of graph.edges) {
    const edges = incoming.get(edge.to);
    if (edges) edges.push(edge);
  }
  return incoming;
}

/**
 * @param {JourneyGraph} graph
 * @returns {Map<string, Edge[]>}
 */
export function outgoingByNode(graph) {
  /** @type {Map<string, Edge[]>} */
  const outgoing = new Map();
  for (const id of graph.nodes.keys()) outgoing.set(id, []);
  for (const edge of graph.edges) {
    const edges = outgoing.get(edge.from);
    if (edges) edges.push(edge);
  }
  return outgoing;
}

/**
 * @param {JourneyGraph} graph
 * @returns {boolean}
 */
function hasCycle(graph) {
  /** @type {Set<string>} */
  const visiting = new Set();
  /** @type {Set<string>} */
  const visited = new Set();
  const outgoing = outgoingByNode(graph);

  /**
   * @param {string} id
   * @returns {boolean}
   */
  function visit(id) {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const edge of outgoing.get(id) ?? []) {
      if (!graph.nodes.has(edge.to)) continue;
      if (visit(edge.to)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  }

  for (const id of graph.nodes.keys()) {
    if (visit(id)) return true;
  }
  return false;
}
