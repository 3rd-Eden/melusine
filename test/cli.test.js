// @ts-check

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);

/**
 * @param {string[]} args
 * @returns {Promise<{ stdout: string, stderr: string }>}
 */
function melusine(args) {
  return execFileAsync(process.execPath, ['src/cli.js', ...args], {
    cwd: new URL('..', import.meta.url),
  });
}

test('CLI validates a journey chart without a catalog', async () => {
  const { stderr } = await melusine(['validate', 'examples/vending/journey.md']);

  assert.match(stderr, /valid: examples\/vending\/journey\.md/);
});

test('CLI validates catalog references when a catalog is provided', async () => {
  const { stderr } = await melusine(['validate', 'examples/vending/journey.md', '--catalog', 'examples/vending/catalog.js']);

  assert.match(stderr, /valid: examples\/vending\/journey\.md/);
});

test('CLI reports validation errors with a non-zero exit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-cli-'));
  const invalidPath = join(dir, 'invalid.md');
  await writeFile(invalidPath, '# no chart\n', 'utf8');

  await assert.rejects(
    melusine(['validate', invalidPath]),
    /** @param {unknown} error */
    (error) => {
      assert.ok(isExecError(error));
      assert.equal(error.code, 1);
      assert.match(error.stderr, /JOURNEY_NO_MERMAID/);
      return true;
    },
  );
});

test('CLI reports catalog role mismatches with a non-zero exit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-cli-'));
  const journeyPath = join(dir, 'bad.md');
  const catalogPath = join(dir, 'catalog.js');
  await writeFile(journeyPath, [
    '```mermaid',
    'graph TD',
    '  start(["Start"]) --> step["Step"]',
    '  step --> done(["Done"])',
    '```',
    '',
  ].join('\n'), 'utf8');
  await writeFile(catalogPath, [
    `import { scorer, task } from ${JSON.stringify(new URL('../src/index.js', import.meta.url).href)};`,
    `export default { start: task(() => undefined), step: scorer(() => true), done: scorer(() => true) };`,
    '',
  ].join('\n'), 'utf8');

  await assert.rejects(
    melusine(['validate', journeyPath, '--catalog', catalogPath]),
    /** @param {unknown} error */
    (error) => {
      assert.ok(isExecError(error));
      assert.equal(error.code, 1);
      assert.match(error.stderr, /JOURNEY_CATALOG_ROLE/);
      return true;
    },
  );
});

test('CLI test runs a journey directly with the catalog', async () => {
  const { stderr } = await melusine(['test', 'examples/onboarding/journey.md', '--catalog', 'examples/onboarding/catalog.js']);

  assert.match(stderr, /passed: examples\/onboarding\/journey\.md/);
});

test('CLI test reports gaps with a non-zero exit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-cli-'));
  const journeyPath = join(dir, 'gap.md');
  const text = await readFile(new URL('../examples/vending/journey.md', import.meta.url), 'utf8');
  await writeFile(journeyPath, text.replace('  dispense: { args: ["cola"] }\n', ''), 'utf8');

  await assert.rejects(
    melusine(['test', journeyPath, '--catalog', 'examples/vending/catalog.js']),
    /** @param {unknown} error */
    (error) => {
      assert.ok(isExecError(error));
      assert.equal(error.code, 1);
      assert.match(error.stderr, /gap hole \[dispense\]/);
      return true;
    },
  );
});

test('CLI compile writes a generated wrapper', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-cli-'));
  const outPath = join(dir, 'vending.test.mjs');

  const { stderr } = await melusine([
    'compile',
    'examples/vending/journey.md',
    '--catalog',
    'examples/vending/catalog.js',
    '--out',
    outPath,
  ]);

  assert.match(stderr, /compiled:/);
  const code = await readFile(outPath, 'utf8');
  assert.match(code, /runText/);
  assert.doesNotMatch(code, /dispense: task/);
  await execFileAsync(process.execPath, ['--test', outPath], { cwd: dir });
});

/**
 * @param {unknown} error
 * @returns {error is Error & { code: number, stdout: string, stderr: string }}
 */
function isExecError(error) {
  return error instanceof Error
    && typeof Reflect.get(error, 'code') === 'number'
    && typeof Reflect.get(error, 'stdout') === 'string'
    && typeof Reflect.get(error, 'stderr') === 'string';
}
