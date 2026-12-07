// @ts-check

import { AssertionError } from 'node:assert';
import {
  expectedRole,
  getCatalogEntry,
  isGapSignal,
  missingRequiredInput,
  normalizeScoreResult,
  readNodeConfig,
  storageKeyFor,
  validateCatalog,
} from './catalog.js';
import { parse } from './parse.js';
import { outgoingByNode } from './validate.js';
import { selectDecisionEdge } from './walk.js';

/**
 * @typedef {import('./types.js').Catalog} Catalog
 * @typedef {import('./types.js').Diagnostic} Diagnostic
 * @typedef {import('./types.js').ExecutedStep} ExecutedStep
 * @typedef {import('./types.js').Gap} Gap
 * @typedef {import('./types.js').GapSignal} GapSignal
 * @typedef {import('./types.js').Node} Node
 * @typedef {import('./types.js').ParseResult} ParseResult
 * @typedef {import('./types.js').RunError} RunError
 * @typedef {import('./types.js').RunOptions} RunOptions
 * @typedef {import('./types.js').RunResult} RunResult
 * @typedef {import('./types.js').RunScorerOptions} RunScorerOptions
 * @typedef {import('./types.js').ScorerOutcome} ScorerOutcome
 * @typedef {import('./types.js').ScorerReturn} ScorerReturn
 * @typedef {import('./types.js').ScoreStep} ScoreStep
 */

/**
 * Invoke and classify a scorer independently of a journey.
 *
 * @param {() => ScorerReturn | Promise<ScorerReturn>} invoke
 * @param {RunScorerOptions} [options]
 * @returns {Promise<ScorerOutcome>}
 */
export async function runScorer(invoke, { threshold } = {}) {
  if (typeof invoke !== 'function') {
    throw new TypeError('runScorer() requires a function');
  }
  if (threshold !== undefined && !Number.isFinite(threshold)) {
    throw new TypeError('runScorer() option `threshold` must be a finite number when provided');
  }

  let value;
  try {
    value = await invoke();
  } catch (error) {
    if (error instanceof AssertionError) {
      const { message, actual, expected } = error;
      return {
        outcome: 'assertion_failure',
        result: { pass: false, message, actual, expected },
        diagnostic: message,
      };
    }
    return {
      outcome: 'execution_error',
      error,
      diagnostic: error instanceof Error ? error.message : String(error),
    };
  }

  if (isGapSignal(value)) return { outcome: 'gap', gap: value };

  const result = normalizeScoreResult(value, threshold);
  if (result.pass) return { outcome: 'passed', result };

  return {
    outcome: 'assertion_failure',
    result,
    diagnostic: result.message ?? (value === false ? 'assertion returned false' : 'score did not pass'),
  };
}

/**
 * Execute a parsed journey directly against a reusable catalog.
 *
 * Structural and catalog validation errors short-circuit before catalog
 * functions run. Programmer errors in catalog definitions or scorer return
 * shapes throw.
 *
 * @param {ParseResult} parsed Parsed journey.
 * @param {Catalog} catalog Reusable catalog.
 * @param {RunOptions} [options] Run options.
 * @returns {Promise<RunResult>}
 */
export async function run(parsed, catalog, options = {}) {
  const structuralDiagnostics = parsed.diagnostics;
  if (hasErrors(structuralDiagnostics)) {
    return emptyResult(parsed, structuralDiagnostics);
  }

  const diagnostics = structuralDiagnostics.concat(validateCatalog(parsed.graph, parsed.bindings, catalog, options));
  if (hasErrors(diagnostics)) {
    return emptyResult(parsed, diagnostics);
  }

  const outgoing = outgoingByNode(parsed.graph);
  /** @type {Record<string, unknown>} */
  const context = {};
  /** @type {ExecutedStep[]} */
  const steps = [];
  /** @type {ScoreStep[]} */
  const scores = [];
  /** @type {Gap[]} */
  const gaps = [];
  /** @type {RunError[]} */
  const errors = [];

  let current = parsed.graph.start;
  while (current) {
    const node = parsed.graph.nodes.get(current);
    if (!node) break;

    const config = readNodeConfig(parsed.bindings.get(node.id), node.id);
    const entry = getCatalogEntry(catalog, config.use);
    const missing = missingRequiredInput(entry, config, node.id);
    if (missing) {
      collectGap(node, config.use, missing, gaps, steps);
      break;
    }

    const call = {
      args: config.args,
      context,
      meta: parsed.meta,
      node,
      previous: steps,
      config,
      key: config.use,
    };

    if (entry.kind === 'task') {
      try {
        const output = await entry.run(call);
        if (isGapSignal(output)) {
          collectGap(node, config.use, output, gaps, steps);
          break;
        }

        const storedAs = storageKeyFor(entry, config, node);
        context[storedAs] = output;
        steps.push({
          type: 'task',
          node,
          entryKey: config.use,
          args: config.args,
          output,
          storedAs,
        });
        current = (outgoing.get(node.id) ?? [])[0]?.to ?? '';
      } catch (error) {
        const runError = {
          nodeId: node.id,
          entryKey: config.use,
          message: error instanceof Error ? error.message : String(error),
        };
        errors.push(runError);
        steps.push({ type: 'error', node, entryKey: config.use, error: runError });
        break;
      }
    } else {
      const scored = await runScorer(() => entry.run(call), { threshold: entry.threshold });
      if (scored.outcome === 'gap') {
        collectGap(node, config.use, scored.gap, gaps, steps);
        break;
      }
      if (scored.outcome === 'execution_error') {
        const runError = {
          nodeId: node.id,
          entryKey: config.use,
          message: scored.diagnostic,
        };
        errors.push(runError);
        steps.push({ type: 'error', node, entryKey: config.use, error: runError });
        break;
      }

      const { result } = scored;
      const role = expectedRole(node, parsed.graph.start) === 'scorer' && node.kind === 'decision' ? 'decision' : 'outcome';
      /** @type {ScoreStep} */
      const scoreStep = {
        type: 'score',
        node,
        entryKey: config.use,
        role,
        args: config.args,
        result,
      };

      if (node.kind === 'decision') {
        const edge = selectDecisionEdge(outgoing.get(node.id) ?? [], result.pass);
        if (edge?.label) scoreStep.branch = edge.label;
        steps.push(scoreStep);
        scores.push(scoreStep);
        current = edge?.to ?? '';
      } else {
        steps.push(scoreStep);
        scores.push(scoreStep);
        current = (outgoing.get(node.id) ?? [])[0]?.to ?? '';
      }
    }
  }

  return {
    ok: diagnostics.every((diagnostic) => diagnostic.severity !== 'error')
      && gaps.length === 0
      && errors.length === 0
      && scores.filter((score) => score.role === 'outcome').every((score) => score.result.pass),
    meta: parsed.meta,
    context,
    steps,
    scores,
    gaps,
    errors,
    diagnostics,
  };
}

/**
 * Parse and execute a journey directly against a reusable catalog.
 *
 * @param {string} text Markdown journey text.
 * @param {Catalog} catalog Reusable catalog.
 * @param {RunOptions} [options] Run options.
 * @returns {Promise<RunResult>}
 */
export function runText(text, catalog, options = {}) {
  return run(parse(text), catalog, options);
}

/**
 * Format diagnostics, gaps, runtime errors, and failed outcome scores for CLI
 * output and generated node:test assertions.
 *
 * @param {RunResult} result Run result.
 * @returns {string}
 */
export function formatRunFailure(result) {
  /** @type {string[]} */
  const lines = [];

  for (const diagnostic of result.diagnostics) {
    if (diagnostic.severity === 'error') {
      lines.push(`${diagnostic.code}${diagnostic.node ? ` [${diagnostic.node}]` : ''}: ${diagnostic.message}`);
    }
  }
  for (const gap of result.gaps) {
    lines.push(`gap ${gap.kind} [${gap.nodeId}]: ${gap.reason}`);
  }
  for (const error of result.errors) {
    lines.push(`error [${error.nodeId}]: ${error.message}`);
  }
  for (const score of result.scores) {
    if (score.role === 'outcome' && !score.result.pass) {
      lines.push(`failed scorer [${score.node.id}]: ${score.result.message ?? 'score did not pass'}`);
    }
  }

  return lines.length > 0 ? lines.join('\n') : 'journey did not pass';
}

/**
 * @param {ParseResult} parsed
 * @param {Diagnostic[]} diagnostics
 * @returns {RunResult}
 */
function emptyResult(parsed, diagnostics) {
  return {
    ok: false,
    meta: parsed.meta,
    context: {},
    steps: [],
    scores: [],
    gaps: [],
    errors: [],
    diagnostics,
  };
}

/**
 * @param {Diagnostic[]} diagnostics
 * @returns {boolean}
 */
function hasErrors(diagnostics) {
  return diagnostics.some((diagnostic) => diagnostic.severity === 'error');
}

/**
 * @param {Node} node
 * @param {string} entryKey
 * @param {GapSignal} signal
 * @param {Gap[]} gaps
 * @param {ExecutedStep[]} steps
 */
function collectGap(node, entryKey, signal, gaps, steps) {
  const gap = { nodeId: node.id, entryKey, kind: signal.kind, reason: signal.reason };
  gaps.push(gap);
  steps.push({ type: 'gap', node, entryKey, gap });
}
