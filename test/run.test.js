// @ts-check

import assert from 'node:assert/strict';
import test from 'node:test';
import { runText, scorer, task } from '../src/index.js';
import { journey, linearCatalog } from './helpers.js';

test('tasks store return values under node id by default and frontmatter as overrides aliases', async () => {
  const result = await runText(journey(`
graph TD
  start(["Start"]) --> createCheckout["Create checkout"]
  createCheckout --> assertReady(["Ready"])
`, `
journey: checkout
nodes:
  start: { as: setup }
  createCheckout: { as: checkout }
`), {
    start: task(() => ({ booted: true })),
    createCheckout: task(({ context }) => ({ booted: context.setup.booted, status: 'ready' })),
    assertReady: scorer(({ context }) => context.checkout.status === 'ready' && context.checkout.booted === true),
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.context.checkout, { booted: true, status: 'ready' });
});

test('catalog functions receive args, meta, node, and previous execution state', async () => {
  const seen = {};
  const result = await runText(journey(`
graph TD
  start(["Start"]) --> step["Step"]
  step --> done(["Done"])
`, `
journey: context-test
nodes:
  step: { args: [42], custom: "value" }
`), {
    start: task(() => 'start'),
    step: task((input) => {
      Object.assign(seen, {
        args: input.args,
        meta: input.meta.journey,
        node: input.node.id,
        previous: input.previous.length,
        option: input.config.options.custom,
      });
      return 'step';
    }),
    done: scorer(() => true),
  });

  assert.equal(result.ok, true);
  assert.deepEqual(seen, { args: [42], meta: 'context-test', node: 'step', previous: 1, option: 'value' });
});

test('decision scorers select the no branch when they fail', async () => {
  const result = await runText(journey(`
graph TD
  start(["Start"]) --> choose
  choose{"Choose?"}
  choose -->|yes| yesEnd(["Yes"])
  choose -->|no| noEnd(["No"])
`), {
    start: task(() => undefined),
    choose: scorer(() => false),
    yesEnd: scorer(() => false),
    noEnd: scorer(() => true),
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.steps.map((step) => step.node.id), ['start', 'choose', 'noEnd']);
  assert.equal(result.scores[0]?.branch, 'no');
});

test('terminal scorer failure makes the run fail with normalized details', async () => {
  const result = await runText(journey(`
graph TD
  start(["Start"]) --> done(["Done"])
`), {
    start: task(() => undefined),
    done: scorer(() => ({ score: 0.8, message: 'close match' })),
  });

  assert.equal(result.ok, false);
  assert.deepEqual(result.scores[0]?.result, { pass: false, score: 0.8, threshold: 1, message: 'close match' });
});

test('malformed scorer returns throw as programmer errors', async () => {
  await assert.rejects(
    runText(journey(`
graph TD
  start(["Start"]) --> done(["Done"])
`), {
      start: task(() => undefined),
      // @ts-expect-error Deliberately invalid return shape for runtime guard coverage.
      done: scorer(() => 'pass'),
    }),
    /invalid result/i,
  );
});

test('deterministic catalogs produce deterministic reportable results', async () => {
  const text = journey(`
graph TD
  start(["Start"]) --> step["Step"]
  step --> done(["Done"])
`);

  const first = await runText(text, linearCatalog());
  const second = await runText(text, linearCatalog());

  assert.equal(JSON.stringify(first.gaps), JSON.stringify(second.gaps));
  assert.equal(JSON.stringify(first.scores), JSON.stringify(second.scores));
  assert.equal(JSON.stringify(first.errors), JSON.stringify(second.errors));
});
