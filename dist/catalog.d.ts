/**
 * Wrap a reusable project action for use by one or more journeys.
 *
 * @param {import('./types.js').TaskHandler} handler Function to run.
 * @param {TaskOptions} [options] Task metadata and requirements.
 * @returns {import('./types.js').TaskEntry}
 */
export function task(handler: import("./types.js").TaskHandler, options?: TaskOptions): import("./types.js").TaskEntry;
/**
 * Wrap a reusable project scorer for use by one or more journeys.
 *
 * @param {import('./types.js').ScorerHandler} handler Function to score.
 * @param {ScorerOptions} [options] Scorer metadata and requirements.
 * @returns {import('./types.js').ScorerEntry}
 */
export function scorer(handler: import("./types.js").ScorerHandler, options?: ScorerOptions): import("./types.js").ScorerEntry;
/**
 * Create an explicit unresolved task/scorer result.
 *
 * @param {string} reason Why the step is pending.
 * @returns {GapSignal}
 */
export function todo(reason: string): GapSignal;
/**
 * Create an explicit missing-input result.
 *
 * @param {string} reason What input is missing.
 * @returns {GapSignal}
 */
export function hole(reason: string): GapSignal;
/**
 * Validate catalog references and graph/catalog role compatibility.
 *
 * @param {JourneyGraph} graph Parsed graph.
 * @param {Map<string, Binding>} bindings Node id to frontmatter config.
 * @param {Catalog} catalog Catalog object.
 * @param {RunOptions} [options] Validation options.
 * @returns {Diagnostic[]}
 */
export function validateCatalog(graph: JourneyGraph, bindings: Map<string, Binding>, catalog: Catalog, options?: RunOptions): Diagnostic[];
/**
 * Read one node's frontmatter binding into the catalog config model.
 *
 * @param {Binding | undefined} binding Raw frontmatter binding.
 * @param {string} nodeId Source node id.
 * @param {Diagnostic[]} [diagnostics] Diagnostics sink.
 * @returns {NodeConfig}
 */
export function readNodeConfig(binding: Binding | undefined, nodeId: string, diagnostics?: Diagnostic[]): NodeConfig;
/**
 * Resolve one catalog entry and validate its shape.
 *
 * @param {Catalog} catalog Catalog object.
 * @param {string} key Catalog key.
 * @returns {CatalogEntry}
 */
export function getCatalogEntry(catalog: Catalog, key: string): CatalogEntry;
/**
 * @param {unknown} value
 * @returns {value is GapSignal}
 */
export function isGapSignal(value: unknown): value is GapSignal;
/**
 * Normalize a scorer return value into Melusine's result model.
 *
 * @param {unknown} value Raw scorer return.
 * @param {number | undefined} entryThreshold Default threshold from scorer metadata.
 * @returns {ScoreResult}
 */
export function normalizeScoreResult(value: unknown, entryThreshold: number | undefined): ScoreResult;
/**
 * @param {Node} node
 * @param {string} start
 * @returns {'task' | 'scorer'}
 */
export function expectedRole(node: Node, start: string): "task" | "scorer";
/**
 * @param {CatalogEntry} entry
 * @param {NodeConfig} config
 * @param {string} nodeId
 * @returns {GapSignal | undefined}
 */
export function missingRequiredInput(entry: CatalogEntry, config: NodeConfig, nodeId: string): GapSignal | undefined;
/**
 * @param {CatalogEntry} entry
 * @param {NodeConfig} config
 * @param {Node} node
 * @returns {string}
 */
export function storageKeyFor(entry: CatalogEntry, config: NodeConfig, node: Node): string;
export type Binding = import("./types.js").Binding;
export type Catalog = import("./types.js").Catalog;
export type CatalogEntry = import("./types.js").CatalogEntry;
export type Diagnostic = import("./types.js").Diagnostic;
export type GapSignal = import("./types.js").GapSignal;
export type JourneyGraph = import("./types.js").JourneyGraph;
export type Node = import("./types.js").Node;
export type NodeConfig = import("./types.js").NodeConfig;
export type NumericScore = import("./types.js").NumericScore;
export type RunOptions = import("./types.js").RunOptions;
export type ScoreResult = import("./types.js").ScoreResult;
export type ScorerOptions = import("./types.js").ScorerOptions;
export type StructuredScore = import("./types.js").StructuredScore;
export type TaskOptions = import("./types.js").TaskOptions;
