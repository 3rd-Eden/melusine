// @ts-check

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('package keeps yaml as the only runtime dependency', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

  assert.equal(pkg.name, 'melusine');
  assert.deepEqual(Object.keys(pkg.dependencies), ['yaml']);
  assert.deepEqual(pkg.bin, { melusine: './src/cli.js' });
  assert.ok(pkg.devDependencies.typescript);
  assert.ok(pkg.devDependencies['@types/node']);
});

test('build emits public declaration types from JSDoc', async () => {
  const indexDeclaration = await readFile(new URL('../dist/index.d.ts', import.meta.url), 'utf8');
  const parseDeclaration = await readFile(new URL('../dist/parse.d.ts', import.meta.url), 'utf8');
  const typesDeclaration = await readFile(new URL('../dist/types.d.ts', import.meta.url), 'utf8');

  assert.match(indexDeclaration, /export \{ parse \}/);
  assert.match(indexDeclaration, /export \{ task, scorer/);
  assert.match(indexDeclaration, /export \{ run, runText, runScorer/);
  assert.doesNotMatch(indexDeclaration, /export type Target/);
  assert.match(parseDeclaration, /export function parse/);
  assert.match(typesDeclaration, /export type RunResult/);
  assert.match(typesDeclaration, /export type ScorerOutcome/);
});
