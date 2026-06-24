// @ts-check

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { generateTest } from '../src/index.js';
import { journey } from './helpers.js';

const execFileAsync = promisify(execFile);

test('generateTest creates a wrapper that calls the runner without inlining catalog functions', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-generate-'));
  const journeyPath = join(dir, 'journey.md');
  const catalogPath = join(dir, 'catalog.js');
  const outPath = join(dir, 'journey.test.mjs');

  await writeFile(journeyPath, journey(`
graph TD
  start(["Start"]) --> done(["Done"])
`), 'utf8');
  await writeFile(catalogPath, [
    `import { scorer, task } from ${JSON.stringify(new URL('../src/index.js', import.meta.url).href)};`,
    `export default { start: task(() => undefined), done: scorer(() => true) };`,
    ``,
  ].join('\n'), 'utf8');

  const code = generateTest({
    journeyPath,
    catalogPath,
    outPath,
    packageName: new URL('../src/index.js', import.meta.url).href,
  });
  await writeFile(outPath, code, 'utf8');

  assert.match(code, /runText/);
  assert.match(code, /catalog object/);
  assert.doesNotMatch(code, /done: scorer/);

  await execFileAsync(process.execPath, ['--test', outPath], { cwd: dir });
});
