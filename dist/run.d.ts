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
export function runScorer(invoke: () => ScorerReturn | Promise<ScorerReturn>, { threshold }?: RunScorerOptions): Promise<ScorerOutcome>;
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
export function run(parsed: ParseResult, catalog: Catalog, options?: RunOptions): Promise<RunResult>;
/**
 * Parse and execute a journey directly against a reusable catalog.
 *
 * @param {string} text Markdown journey text.
 * @param {Catalog} catalog Reusable catalog.
 * @param {RunOptions} [options] Run options.
 * @returns {Promise<RunResult>}
 */
export function runText(text: string, catalog: Catalog, options?: RunOptions): Promise<RunResult>;
/**
 * Format diagnostics, gaps, runtime errors, and failed outcome scores for CLI
 * output and generated node:test assertions.
 *
 * @param {RunResult} result Run result.
 * @returns {string}
 */
export function formatRunFailure(result: RunResult): string;
export type Catalog = import("./types.js").Catalog;
export type Diagnostic = import("./types.js").Diagnostic;
export type ExecutedStep = import("./types.js").ExecutedStep;
export type Gap = import("./types.js").Gap;
export type GapSignal = import("./types.js").GapSignal;
export type Node = import("./types.js").Node;
export type ParseResult = import("./types.js").ParseResult;
export type RunError = import("./types.js").RunError;
export type RunOptions = import("./types.js").RunOptions;
export type RunResult = import("./types.js").RunResult;
export type RunScorerOptions = import("./types.js").RunScorerOptions;
export type ScorerOutcome = import("./types.js").ScorerOutcome;
export type ScorerReturn = import("./types.js").ScorerReturn;
export type ScoreStep = import("./types.js").ScoreStep;
