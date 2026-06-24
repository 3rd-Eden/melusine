// @ts-check

import { basename, dirname, relative, sep } from 'node:path';

/**
 * @typedef {import('./types.js').GenerateOptions} GenerateOptions
 */

/**
 * Generate a small node:test wrapper that calls Melusine's direct runner.
 *
 * @param {GenerateOptions} options Generation options.
 * @returns {string}
 */
export function generateTest(options) {
  const packageName = options.packageName ?? 'melusine';
  const outDir = options.outPath ? dirname(options.outPath) : process.cwd();
  const journeySpecifier = toImportSpecifier(relative(outDir, options.journeyPath));
  const catalogSpecifier = toImportSpecifier(relative(outDir, options.catalogPath));
  const testName = options.testName ?? `journey: ${basename(options.journeyPath)}`;
  const catalogExpression = options.exportName
    ? `catalogModule[${JSON.stringify(options.exportName)}]`
    : '(catalogModule.default ?? catalogModule.catalog)';

  return [
    `import test from 'node:test';`,
    `import assert from 'node:assert/strict';`,
    `import { readFile } from 'node:fs/promises';`,
    `import { formatRunFailure, runText } from ${JSON.stringify(packageName)};`,
    `import * as catalogModule from ${JSON.stringify(catalogSpecifier)};`,
    ``,
    `const catalog = ${catalogExpression};`,
    `const journeyUrl = new URL(${JSON.stringify(journeySpecifier)}, import.meta.url);`,
    ``,
    `test(${JSON.stringify(testName)}, async () => {`,
    `  assert.ok(catalog && typeof catalog === 'object', 'catalog module did not export a catalog object');`,
    `  const text = await readFile(journeyUrl, 'utf8');`,
    `  const result = await runText(text, catalog);`,
    `  assert.equal(result.ok, true, formatRunFailure(result));`,
    `});`,
    ``,
  ].join('\n');
}

/**
 * @param {string} value
 * @returns {string}
 */
function toImportSpecifier(value) {
  const normalized = value.split(sep).join('/');
  return normalized.startsWith('.') ? normalized : `./${normalized}`;
}
