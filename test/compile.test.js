// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { compileText, task } from '../src/index.js';
import { journey, linearCatalog } from './helpers.js';

test('compileText is a catalog-runner alias', async () => {
  const result = await compileText(journey(`
graph TD
  start(["Start"]) --> step["Step"]
  step --> done(["Done"])
`), linearCatalog());

  assert.equal(result.ok, true);
  assert.equal(result.context.subject.count, 1);
});

test('compileText short-circuits parse errors before catalog functions run', async () => {
  let called = false;
  const result = await compileText('# no diagram', {
    start: task(() => {
      called = true;
    }),
  });

  assert.equal(result.ok, false);
  assert.equal(called, false);
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_NO_MERMAID'));
});
