// @ts-check

export { parse } from './parse.js';
export { task, scorer, todo, hole, normalizeScoreResult, validateCatalog } from './catalog.js';
export { run, runText, runScorer, formatRunFailure } from './run.js';
export { compile, compileText } from './compile.js';
export { generateTest } from './generate.js';
export * from './types.js';

/**
 * @typedef {import('./types.js').NodeKind} NodeKind
 * @typedef {import('./types.js').Node} Node
 * @typedef {import('./types.js').Edge} Edge
 * @typedef {import('./types.js').JourneyGraph} JourneyGraph
 * @typedef {import('./types.js').Binding} Binding
 * @typedef {import('./types.js').Diagnostic} Diagnostic
 * @typedef {import('./types.js').ParseResult} ParseResult
 * @typedef {import('./types.js').NodeConfig} NodeConfig
 * @typedef {import('./types.js').CatalogCall} CatalogCall
 * @typedef {import('./types.js').TaskEntry} TaskEntry
 * @typedef {import('./types.js').ScorerEntry} ScorerEntry
 * @typedef {import('./types.js').CatalogEntry} CatalogEntry
 * @typedef {import('./types.js').Catalog} Catalog
 * @typedef {import('./types.js').ScoreResult} ScoreResult
 * @typedef {import('./types.js').Gap} Gap
 * @typedef {import('./types.js').RunResult} RunResult
 * @typedef {import('./types.js').RunOptions} RunOptions
 */
