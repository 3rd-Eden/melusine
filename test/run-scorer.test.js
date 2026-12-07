// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { runScorer, runText, scorer, task, todo, hole, formatRunFailure } from 'melusine';
import { journey } from './helpers.js';

const linear = journey(`
graph TD
  start(["Start"]) --> done(["Done"])
`);

test('standalone execution passes, normalizes scores, and respects explicit verdicts', async () => {
  assert.deepEqual(await runScorer(() => assert.equal('ready', 'ready')), {
    outcome: 'passed',
    result: { pass: true },
  });
  assert.deepEqual(await runScorer(async () => 0.8, { threshold: 0.7 }), {
    outcome: 'passed',
    result: { pass: true, score: 0.8, threshold: 0.7 },
  });
  assert.deepEqual(await runScorer(() => false), {
    outcome: 'assertion_failure',
    result: { pass: false },
    diagnostic: 'assertion returned false',
  });
  assert.deepEqual(await runScorer(() => ({ ok: false, message: 'missing receipt', actual: 0, expected: 1 })), {
    outcome: 'assertion_failure',
    result: { pass: false, message: 'missing receipt', actual: 0, expected: 1 },
    diagnostic: 'missing receipt',
  });
  assert.deepEqual(await runScorer(() => ({ ok: true })), {
    outcome: 'passed',
    result: { pass: true },
  });
});

test('standalone execution normalizes prototype verdicts', async () => {
  class Verdict {
    get ok() {
      return false;
    }
  }

  assert.deepEqual(await runScorer(() => new Verdict()), {
    outcome: 'assertion_failure',
    result: { pass: false },
    diagnostic: 'score did not pass',
  });
});

test('standalone execution rejects conflicting prototype verdicts', async () => {
  const verdict = Object.assign(Object.create({ ok: false }), { pass: true });
  await assert.rejects(runScorer(() => verdict), /invalid result.*`ok`/);
});

test('standalone execution preserves gaps and distinguishes execution errors from assertions', async () => {
  const error = new Error('fixture unavailable');
  assert.deepEqual(await runScorer(async () => { throw error; }), {
    outcome: 'execution_error',
    error,
    diagnostic: 'fixture unavailable',
  });
  assert.deepEqual(await runScorer(() => { throw 'fixture unavailable'; }), {
    outcome: 'execution_error',
    error: 'fixture unavailable',
    diagnostic: 'fixture unavailable',
  });
  const gap = hole('fixture required');
  assert.deepEqual(await runScorer(() => gap), { outcome: 'gap', gap });
});

test('standalone execution rejects malformed and ambiguous verdicts', async () => {
  for (const value of [{ ok: 'false' }, { ok: false, pass: true }, { ok: false, score: 1 }]) {
    // @ts-expect-error Deliberately invalid return shapes for runtime guard coverage.
    await assert.rejects(runScorer(() => value), /invalid result.*`ok`/);
  }
});

test('standalone and journey execution turn a thrown Node assertion into the same failed score', async () => {
  const check = async () => assert.strictEqual('missing', 'ready', 'expected a ready receipt');
  const direct = await runScorer(check);
  const result = await runText(linear, {
    start: task(() => undefined),
    done: scorer(check),
  });
  assert.equal(direct.outcome, 'assertion_failure');
  assert.match(direct.diagnostic, /^expected a ready receipt/);
  assert.deepEqual(direct.result, {
    pass: false,
    message: direct.diagnostic,
    actual: 'missing',
    expected: 'ready',
  });
  assert.equal(result.ok, false);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.scores[0]?.result, direct.result);
  assert.equal(formatRunFailure(result), `failed scorer [done]: ${direct.diagnostic}`);
});

test('journey execution collects explicit verdicts, exceptions, and gaps', async () => {
  const start = task(() => undefined);
  const passed = await runText(linear, { start, done: scorer(() => assert.equal('ready', 'ready')) });
  assert.equal(passed.ok, true);
  assert.deepEqual(passed.scores[0]?.result, { pass: true });

  const failed = await runText(linear, { start, done: scorer(() => ({ ok: false })) });
  assert.equal(failed.ok, false);
  assert.deepEqual(failed.scores[0]?.result, { pass: false });
  assert.deepEqual(failed.errors, []);

  const broken = await runText(linear, {
    start,
    done: scorer(() => { throw new Error('fixture unavailable'); }),
  });
  assert.equal(broken.ok, false);
  assert.deepEqual(broken.scores, []);
  assert.deepEqual(broken.errors, [
    { nodeId: 'done', entryKey: 'done', message: 'fixture unavailable' },
  ]);
  assert.equal(formatRunFailure(broken), 'error [done]: fixture unavailable');

  const pending = await runText(linear, { start, done: scorer(() => todo('fixture pending')) });
  assert.equal(pending.ok, false);
  assert.deepEqual(pending.scores, []);
  assert.deepEqual(pending.gaps, [
    { nodeId: 'done', entryKey: 'done', kind: 'todo', reason: 'fixture pending' },
  ]);
});
