// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from '../src/index.js';
import { enumeratePaths, selectDecisionEdge } from '../src/walk.js';
import { journey } from './helpers.js';

test('enumeratePaths preserves branch source order', () => {
  const parsed = parse(journey(`
graph TD
  start(["Start"]) --> choose
  choose{"Choose?"}
  choose -->|yes| yesEnd(["Yes"])
  choose -->|no| noEnd(["No"])
`));

  assert.deepEqual(enumeratePaths(parsed.graph), [
    ['start', 'choose', 'yesEnd'],
    ['start', 'choose', 'noEnd'],
  ]);
});

test('selectDecisionEdge prefers yes/no and falls back to source order', () => {
  assert.equal(selectDecisionEdge([{ from: 'a', to: 'b', label: 'yes' }], true)?.to, 'b');
  assert.equal(selectDecisionEdge([{ from: 'a', to: 'b', label: 'first' }, { from: 'a', to: 'c', label: 'second' }], false)?.to, 'c');
});
