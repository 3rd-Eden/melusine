// @ts-check

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);

test('melusine init creates a project-local starter and package scripts', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-init-'));
  await writeFile(join(dir, 'package.json'), JSON.stringify({ type: 'module', scripts: {} }, null, 2), 'utf8');

  await execFileAsync(process.execPath, [new URL('../src/cli.js', import.meta.url).pathname, 'init'], { cwd: dir });

  const catalog = await readFile(join(dir, 'melusine.catalog.js'), 'utf8');
  const journeyText = await readFile(join(dir, 'journeys/example.journey.md'), 'utf8');
  const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));

  assert.match(catalog, /task/);
  assert.match(catalog, /scorer/);
  assert.match(journeyText, /as: subject/);
  assert.equal(pkg.scripts['melusine:validate'], 'melusine validate journeys/example.journey.md --catalog melusine.catalog.js');
  assert.equal(pkg.scripts['melusine:test'], 'melusine test journeys/example.journey.md --catalog melusine.catalog.js');
});

test('melusine init refuses to overwrite starter files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-init-'));
  await writeFile(join(dir, 'melusine.catalog.js'), 'existing', 'utf8');

  await assert.rejects(
    execFileAsync(process.execPath, [new URL('../src/cli.js', import.meta.url).pathname, 'init'], { cwd: dir }),
    /refusing to overwrite/,
  );
});

test('melusine init checks all starter files before writing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'melusine-init-'));
  await writeFile(join(dir, 'package.json'), JSON.stringify({ type: 'module' }), 'utf8');
  await mkdir(join(dir, 'journeys'));
  await writeFile(join(dir, 'journeys/example.journey.md'), 'existing', 'utf8');

  await assert.rejects(
    execFileAsync(process.execPath, [new URL('../src/cli.js', import.meta.url).pathname, 'init'], { cwd: dir }),
    /refusing to overwrite/,
  );
  await assert.rejects(readFile(join(dir, 'melusine.catalog.js'), 'utf8'), /ENOENT/);
});
