// @ts-check

import YAML from 'yaml';
import { validate } from './validate.js';

/**
 * @typedef {import('./types.js').Binding} Binding
 * @typedef {import('./types.js').Diagnostic} Diagnostic
 * @typedef {import('./types.js').Edge} Edge
 * @typedef {import('./types.js').JourneyGraph} JourneyGraph
 * @typedef {import('./types.js').Node} Node
 * @typedef {import('./types.js').NodeKind} NodeKind
 * @typedef {import('./types.js').ParseResult} ParseResult
 */

const ID = '[A-Za-z][A-Za-z0-9_-]*';
const PROCESS_RE = new RegExp(`^(${ID})\\s*\\[\\s*(?:"([^"\`]*)"|([^\`\\]]*?))\\s*\\]$`, 'u');
const DECISION_RE = new RegExp(`^(${ID})\\s*\\{\\s*(?:"([^"\`]*)"|([^\`}]*?))\\s*\\}$`, 'u');
const TERMINAL_RE = new RegExp(`^(${ID})\\s*\\(\\s*\\[\\s*(?:"([^"\`]*)"|([^\`\\]]*?))\\s*\\]\\s*\\)$`, 'u');
const BARE_RE = new RegExp(`^${ID}$`, 'u');

/**
 * Parse Markdown containing optional YAML frontmatter and the first Mermaid
 * flowchart fence into the journey IR.
 *
 * Author mistakes are reported as diagnostics. This function only throws for
 * ordinary JavaScript programmer errors outside the supported input contract.
 *
 * @param {string} text Markdown journey text.
 * @returns {ParseResult}
 */
export function parse(text) {
  /** @type {Diagnostic[]} */
  const diagnostics = [];
  const split = splitFrontmatter(text);
  const { bindings, meta } = parseFrontmatter(split.frontmatter, diagnostics);
  const mermaid = extractMermaid(split.body);

  if (!mermaid) {
    return {
      graph: { nodes: new Map(), edges: [], start: '' },
      bindings,
      meta,
      diagnostics: diagnostics.concat({
        severity: 'error',
        code: 'JOURNEY_NO_MERMAID',
        message: 'no mermaid code block found',
      }),
    };
  }

  const parsed = parseMermaid(mermaid, diagnostics);
  const validationDiagnostics = validate(parsed.graph);
  return {
    graph: parsed.graph,
    bindings,
    meta,
    diagnostics: diagnostics.concat(validationDiagnostics),
  };
}

/**
 * @param {string} text
 * @returns {{ frontmatter: string | undefined, body: string }}
 */
function splitFrontmatter(text) {
  if (!text.startsWith('---\n') && !text.startsWith('---\r\n')) {
    return { frontmatter: undefined, body: text };
  }

  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/u.exec(text);
  if (!match) {
    return { frontmatter: undefined, body: text };
  }

  return {
    frontmatter: match[1],
    body: text.slice(match[0].length),
  };
}

/**
 * @param {string | undefined} frontmatter
 * @param {Diagnostic[]} diagnostics
 * @returns {{ bindings: Map<string, Binding>, meta: Record<string, unknown> }}
 */
function parseFrontmatter(frontmatter, diagnostics) {
  /** @type {Map<string, Binding>} */
  const bindings = new Map();
  /** @type {Record<string, unknown>} */
  const meta = {};

  if (frontmatter === undefined) {
    return { bindings, meta };
  }

  try {
    const document = YAML.parse(frontmatter) ?? {};
    if (!isRecord(document)) {
      return { bindings, meta };
    }

    for (const [key, value] of Object.entries(document)) {
      if (key === 'nodes') {
        if (isRecord(value)) {
          for (const [nodeId, binding] of Object.entries(value)) {
            bindings.set(nodeId, binding);
          }
        }
      } else {
        meta[key] = value;
      }
    }
  } catch (error) {
    diagnostics.push({
      severity: 'error',
      code: 'JOURNEY_FRONTMATTER_INVALID',
      message: `frontmatter could not be parsed as YAML: ${error instanceof Error ? error.message : String(error)}`,
    });
  }

  return { bindings, meta };
}

/**
 * @param {string} body
 * @returns {string | undefined}
 */
function extractMermaid(body) {
  const match = /```mermaid[ \t]*\r?\n([\s\S]*?)\r?\n```/iu.exec(body);
  return match?.[1];
}

/**
 * @param {string} mermaid
 * @param {Diagnostic[]} diagnostics
 * @returns {{ graph: JourneyGraph }}
 */
function parseMermaid(mermaid, diagnostics) {
  /** @type {Map<string, Node>} */
  const nodes = new Map();
  /** @type {Edge[]} */
  const edges = [];
  /** @type {Set<string>} */
  const referencedBare = new Set();

  for (const rawLine of mermaid.split(/\r?\n/u)) {
    const line = rawLine.trim().replace(/;$/u, '');
    if (!line || line.startsWith('%%')) continue;
    if (/^(?:graph|flowchart)\s+(?:TD|LR)$/iu.test(line)) continue;

    if (hasUnsupportedEdge(line)) {
      diagnostics.push({
        severity: 'warning',
        code: 'JOURNEY_UNSUPPORTED_EDGE',
        message: `unsupported edge syntax ignored: ${line}`,
      });
      continue;
    }

    const edge = parseEdge(line);
    if (edge) {
      if (edge.from.node) nodes.set(edge.from.node.id, edge.from.node);
      else referencedBare.add(edge.from.id);

      if (edge.to.node) nodes.set(edge.to.node.id, edge.to.node);
      else referencedBare.add(edge.to.id);

      edges.push({ from: edge.from.id, to: edge.to.id, ...(edge.label ? { label: edge.label } : {}) });
      continue;
    }

    const term = parseTerm(line);
    if (term?.node) {
      nodes.set(term.node.id, term.node);
    }
  }

  for (const id of referencedBare) {
    if (!nodes.has(id)) {
      nodes.set(id, { id, kind: 'process', label: id });
      diagnostics.push({
        severity: 'info',
        code: 'JOURNEY_BARE_NODE',
        message: `node '${id}' was referenced without a shape and defaulted to process`,
        node: id,
      });
    }
  }

  return {
    graph: { nodes, edges, start: '' },
  };
}

/**
 * @param {string} line
 * @returns {boolean}
 */
function hasUnsupportedEdge(line) {
  return line.includes('-.->') || line.includes('==>') || (line.includes('---') && !line.includes('-->'));
}

/**
 * @typedef {{ id: string, node?: Node }} ParsedTerm
 * @typedef {{ from: ParsedTerm, to: ParsedTerm, label?: string }} ParsedEdge
 */

/**
 * @param {string} line
 * @returns {ParsedEdge | undefined}
 */
function parseEdge(line) {
  const match = /^(.*?)\s*-->\s*(?:\|\s*([^|]+?)\s*\|\s*)?(.*?)$/u.exec(line);
  if (!match) return undefined;

  const from = parseTerm(match[1].trim());
  const to = parseTerm(match[3].trim());
  if (!from || !to) return undefined;

  const label = match[2]?.trim();
  return { from, to, ...(label ? { label } : {}) };
}

/**
 * Parse either a shaped node term or a bare node id.
 *
 * @param {string} text
 * @returns {ParsedTerm | undefined}
 */
function parseTerm(text) {
  const terminal = TERMINAL_RE.exec(text);
  if (terminal) return termFromMatch(terminal, 'terminal');

  const process = PROCESS_RE.exec(text);
  if (process) return termFromMatch(process, 'process');

  const decision = DECISION_RE.exec(text);
  if (decision) return termFromMatch(decision, 'decision');

  if (BARE_RE.test(text)) return { id: text };

  return undefined;
}

/**
 * @param {RegExpExecArray} match
 * @param {NodeKind} kind
 * @returns {ParsedTerm}
 */
function termFromMatch(match, kind) {
  const id = match[1];
  const label = match[2] ?? match[3]?.trim() ?? id;
  return { id, node: { id, kind, label } };
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
