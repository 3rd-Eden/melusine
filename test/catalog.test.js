// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeScoreResult, scorer, task, todo, hole } from '../src/index.js';

test('task() creates reusable task metadata', () => {
  const entry = task(() => 'value', {
    as: 'subject',
    requiredArgs: 1,
    requiredOptions: ['fixture'],
    meta: { owner: 'test' },
  });

  assert.equal(entry.kind, 'task');
  assert.equal(entry.as, 'subject');
  assert.equal(entry.requiredArgs, 1);
  assert.deepEqual(entry.requiredOptions, ['fixture']);
  assert.deepEqual(entry.meta, { owner: 'test' });
});

test('scorer() creates reusable scorer metadata', () => {
  const entry = scorer(() => true, { threshold: 0.75, requiredArgs: 1 });

  assert.equal(entry.kind, 'scorer');
  assert.equal(entry.threshold, 0.75);
  assert.equal(entry.requiredArgs, 1);
});

test('normalizeScoreResult supports boolean, structured, number, and score object returns', () => {
  assert.deepEqual(normalizeScoreResult(true, undefined), { pass: true });
  assert.deepEqual(normalizeScoreResult({ pass: false, message: 'no', actual: 1, expected: 2 }, undefined), {
    pass: false,
    message: 'no',
    actual: 1,
    expected: 2,
  });
  assert.deepEqual(normalizeScoreResult(0.8, undefined), { pass: false, score: 0.8, threshold: 1 });
  assert.deepEqual(normalizeScoreResult({ score: 0.8, threshold: 0.7, message: 'ok' }, undefined), {
    pass: true,
    score: 0.8,
    threshold: 0.7,
    message: 'ok',
  });
});

test('numeric scorer threshold defaults to entry threshold or 1', () => {
  assert.deepEqual(normalizeScoreResult(0.8, 0.7), { pass: true, score: 0.8, threshold: 0.7 });
  assert.deepEqual(normalizeScoreResult({ score: 0.8 }, undefined), { pass: false, score: 0.8, threshold: 1 });
});

test('invalid scorer returns throw as programmer errors', () => {
  assert.throws(() => normalizeScoreResult('yes', undefined), /invalid result/);
  assert.throws(() => normalizeScoreResult({ score: Number.NaN }, undefined), /non-finite/);
});

test('todo() and hole() create explicit gap signals', () => {
  assert.deepEqual(todo('not built'), { kind: 'todo', reason: 'not built' });
  assert.deepEqual(hole('fixture needed'), { kind: 'hole', reason: 'fixture needed' });
});
