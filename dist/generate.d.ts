/**
 * @typedef {import('./types.js').GenerateOptions} GenerateOptions
 */
/**
 * Generate a small node:test wrapper that calls Melusine's direct runner.
 *
 * @param {GenerateOptions} options Generation options.
 * @returns {string}
 */
export function generateTest(options: GenerateOptions): string;
export type GenerateOptions = import("./types.js").GenerateOptions;
