// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { parse, scorer, task, validateCatalog } from '../src/index.js';
import { journey, linearCatalog } from './helpers.js';

test('catalog validation accepts the start terminal as a task', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> step["Step"]
  step --> done(["Done"])
`));

  const diagnostics = validateCatalog(parsed.graph, parsed.bindings, linearCatalog());
  assert.deepEqual(diagnostics.filter((diagnostic) => diagnostic.severity === 'error'), []);
});

test('catalog validation reports process/scorer role mismatch', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> step["Step"]
  step --> done(["Done"])
`));
  const catalog = { ...linearCatalog(), step: scorer(() => true) };

  const diagnostics = validateCatalog(parsed.graph, parsed.bindings, catalog);
  assert.ok(diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_CATALOG_ROLE' && diagnostic.node === 'step'));
});

test('catalog validation reports decision/task role mismatch', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> choose
  choose{"Choose?"}
  choose -->|yes| done(["Done"])
  choose -->|no| failed(["Failed"])
`));
  const catalog = {
    start: task(() => undefined),
    choose: task(() => true),
    done: scorer(() => true),
    failed: scorer(() => false),
  };

  const diagnostics = validateCatalog(parsed.graph, parsed.bindings, catalog);
  assert.ok(diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_CATALOG_ROLE' && diagnostic.node === 'choose'));
});

test('catalog validation reports non-start terminal/task role mismatch', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> done(["Done"])
`));
  const catalog = { start: task(() => undefined), done: task(() => undefined) };

  const diagnostics = validateCatalog(parsed.graph, parsed.bindings, catalog);
  assert.ok(diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_CATALOG_ROLE' && diagnostic.node === 'done'));
});

test('catalog validation reports missing catalog entries', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> missing["Missing"]
  missing --> done(["Done"])
`));

  const diagnostics = validateCatalog(parsed.graph, parsed.bindings, linearCatalog());
  assert.ok(diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_CATALOG_MISSING' && diagnostic.node === 'missing'));
});

test('catalog validation enforces strict outcome scorer coverage by default', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> choose
  choose{"Choose?"}
  choose -->|yes| done["Done task"]
`));
  const catalog = {
    start: task(() => undefined),
    choose: scorer(() => true),
    done: task(() => undefined),
  };

  const relaxedDiagnostics = validateCatalog(parsed.graph, parsed.bindings, catalog, { countDecisionScorers: true });
  assert.ok(!relaxedDiagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_PATH_WITHOUT_SCORER'));

  const strictDiagnostics = validateCatalog(parsed.graph, parsed.bindings, catalog);
  assert.ok(strictDiagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_PATH_WITHOUT_SCORER'));
});

test('frontmatter use resolves a node to a different catalog key', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> alias["Alias"]
  alias --> done(["Done"])
`, `
journey: alias-test
nodes:
  alias: { use: sharedStep }
`));
  const catalog = {
    start: task(() => undefined),
    sharedStep: task(() => undefined),
    done: scorer(() => true),
  };

  const diagnostics = validateCatalog(parsed.graph, parsed.bindings, catalog);
  assert.deepEqual(diagnostics.filter((diagnostic) => diagnostic.severity === 'error'), []);
});
