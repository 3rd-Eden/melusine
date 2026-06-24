// @ts-check

import { outgoingByNode } from './validate.js';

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
export function enumeratePaths(graph) {
  if (!graph.start) return [];
  const outgoing = outgoingByNode(graph);
  /** @type {string[][]} */
  const paths = [];

  /**
   * @param {string} nodeId
   * @param {string[]} path
   */
  function visit(nodeId, path) {
    const nextPath = [...path, nodeId];
    const edges = outgoing.get(nodeId) ?? [];
    if (edges.length === 0) {
      paths.push(nextPath);
      return;
    }
    for (const edge of edges) {
      visit(edge.to, nextPath);
    }
  }

  visit(graph.start, []);
  return paths;
}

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
export function selectDecisionEdge(edges, pass) {
  const preferred = pass ? 'yes' : 'no';
  const byLabel = edges.find((edge) => (edge.label ?? '').toLowerCase() === preferred);
  if (byLabel) return byLabel;
  return pass ? edges[0] : (edges[1] ?? edges[0]);
}
