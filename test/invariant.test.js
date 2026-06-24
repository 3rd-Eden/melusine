// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { runText, scorer, task, todo } from '../src/index.js';
import { journey } from './helpers.js';

test('missing required task input produces a gap and cannot pass', async () => {
  const result = await runText(journey(`
graph TD
  start(["Start"]) --> needsArg["Needs arg"]
  needsArg --> done(["Done"])
`), {
    start: task(() => undefined),
    needsArg: task(() => 'unreachable', { requiredArgs: 1 }),
    done: scorer(() => true),
  });

  assert.equal(result.ok, false);
  assert.deepEqual(result.gaps, [
    { nodeId: 'needsArg', entryKey: 'needsArg', kind: 'hole', reason: "node 'needsArg' requires at least 1 arg(s)" },
  ]);
  assert.deepEqual(result.steps.map((step) => step.type), ['task', 'gap']);
});

test('explicit todo result produces a gap and cannot pass', async () => {
  const result = await runText(journey(`
graph TD
  start(["Start"]) --> blocked["Blocked"]
  blocked --> done(["Done"])
`), {
    start: task(() => undefined),
    blocked: task(() => todo('not implemented yet')),
    done: scorer(() => true),
  });

  assert.equal(result.ok, false);
  assert.deepEqual(result.gaps, [
    { nodeId: 'blocked', entryKey: 'blocked', kind: 'todo', reason: 'not implemented yet' },
  ]);
});

test('missing catalog entries are validation errors and cannot pass', async () => {
  const result = await runText(journey(`
graph TD
  start(["Start"]) --> missing["Missing"]
  missing --> done(["Done"])
`), {
    start: task(() => undefined),
    done: scorer(() => true),
  });

  assert.equal(result.ok, false);
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_CATALOG_MISSING'));
});
