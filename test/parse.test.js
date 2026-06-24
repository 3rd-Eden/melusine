// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from '../src/index.js';
import { validate } from '../src/validate.js';
import { journey } from './helpers.js';

test('parse reads frontmatter, supported shapes, labels, and edges', () => {
  const result = parse(journey(`
graph TD
  %% ignored comment
  start(["Start<br>Here"]) --> process
  process["Do work"] --> decision
  decision{"Choose?"}
  decision -->|yes| yesEnd(["Yes"])
  decision --> |no| noEnd(["No"])
`));

  assert.deepEqual(result.diagnostics.filter((diagnostic) => diagnostic.severity === 'error'), []);
  assert.equal(result.meta.journey, 'test-journey');
  assert.equal(result.bindings.size, 0);
  assert.equal(result.graph.start, 'start');
  assert.equal(result.graph.nodes.get('start')?.kind, 'terminal');
  assert.equal(result.graph.nodes.get('start')?.label, 'Start<br>Here');
  assert.equal(result.graph.nodes.get('process')?.kind, 'process');
  assert.equal(result.graph.nodes.get('decision')?.kind, 'decision');
  assert.deepEqual(result.graph.edges.map((edge) => edge.label ?? ''), ['', '', 'yes', 'no']);
});

test('parse defaults unshaped bare references to process nodes', () => {
  const result = parse(journey(`
graph TD
  start(["Start"]) --> missing
  missing --> done(["Done"])
`));

  assert.equal(result.graph.nodes.get('missing')?.kind, 'process');
  assert.equal(result.graph.nodes.get('missing')?.label, 'missing');
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_BARE_NODE' && diagnostic.node === 'missing'));
});

test('parse ignores unsupported edge operators with a warning', () => {
  const result = parse(journey(`
graph TD
  start(["Start"]) -.-> done(["Done"])
`));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_UNSUPPORTED_EDGE'));
});

test('parse reports no mermaid block without throwing', () => {
  const result = parse('# No diagram here');
  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_NO_MERMAID'));
  assert.equal(result.graph.nodes.size, 0);
});

test('parse reports malformed YAML as diagnostics, not exceptions', () => {
  const result = parse([
    '---',
    'nodes: [',
    '---',
    '```mermaid',
    'graph TD',
    '  start(["Start"])',
    '```',
  ].join('\n'));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_FRONTMATTER_INVALID'));
});

test('validation reports unknown node references', () => {
  const diagnostics = validate({
    nodes: new Map([['start', { id: 'start', kind: 'terminal', label: 'Start' }]]),
    edges: [{ from: 'start', to: 'missing' }],
    start: '',
  });

  assert.ok(diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_UNKNOWN_NODE' && diagnostic.node === 'missing'));
});

test('validation reports missing terminal start', () => {
  const result = parse(journey(`
graph TD
  start["Start"] --> done(["Done"])
`));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_NO_START'));
});

test('validation reports multiple starts', () => {
  const result = parse(journey(`
graph TD
  start(["Start"])
  other(["Other"])
`));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_MULTIPLE_STARTS'));
});

test('validation reports cycles', () => {
  const result = parse(journey(`
graph TD
  start(["Start"]) --> middle["Middle"]
  middle --> start
`));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_CYCLE'));
});

test('validation reports unsupported branch merges', () => {
  const result = parse(journey(`
graph TD
  start(["Start"]) --> choose
  choose{"Choose?"}
  choose -->|yes| left["Left"]
  choose -->|no| right["Right"]
  left --> done(["Done"])
  right --> done
`));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_MERGE_UNSUPPORTED' && diagnostic.node === 'done'));
});

test('validation reports non-decision branching', () => {
  const result = parse(journey(`
graph TD
  start(["Start"]) --> fork
  fork["Fork"] --> left(["Left"])
  fork --> right(["Right"])
`));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_BRANCH_SHAPE' && diagnostic.node === 'fork'));
});

test('validation reports unlabeled decision branches', () => {
  const result = parse(journey(`
graph TD
  start(["Start"]) --> choose
  choose{"Choose?"} --> done(["Done"])
`));

  assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === 'JOURNEY_UNLABELED_BRANCH' && diagnostic.node === 'choose'));
});
