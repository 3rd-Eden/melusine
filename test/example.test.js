// @ts-check

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import test from 'node:test';
import { generateTest, runText } from '../src/index.js';
import { catalog as onboardingCatalog } from '../examples/onboarding/catalog.js';
import { catalog as orderFulfillmentCatalog } from '../examples/order-fulfillment/catalog.js';
import { catalog as vendingCatalog } from '../examples/vending/catalog.js';

const execFileAsync = promisify(execFile);

const examples = [
  {
    name: 'linear onboarding',
    journey: '../examples/onboarding/journey.md',
    catalogPath: '../examples/onboarding/catalog.js',
    generated: '../examples/onboarding/generated/onboarding.test.mjs',
    runPath: 'examples/onboarding/generated/onboarding.test.mjs',
    catalog: onboardingCatalog,
  },
  {
    name: 'single-branch vending',
    journey: '../examples/vending/journey.md',
    catalogPath: '../examples/vending/catalog.js',
    generated: '../examples/vending/generated/vending.test.mjs',
    runPath: 'examples/vending/generated/vending.test.mjs',
    catalog: vendingCatalog,
  },
  {
    name: 'nested order fulfillment',
    journey: '../examples/order-fulfillment/journey.md',
    catalogPath: '../examples/order-fulfillment/catalog.js',
    generated: '../examples/order-fulfillment/generated/order-fulfillment.test.mjs',
    runPath: 'examples/order-fulfillment/generated/order-fulfillment.test.mjs',
    catalog: orderFulfillmentCatalog,
  },
];

for (const example of examples) {
  test(`${example.name} example direct-runs, matches generated wrapper, and runs green`, async () => {
    const journeyUrl = new URL(example.journey, import.meta.url);
    const catalogUrl = new URL(example.catalogPath, import.meta.url);
    const generatedUrl = new URL(example.generated, import.meta.url);
    const journeyText = await readFile(journeyUrl, 'utf8');
    const expected = await readFile(generatedUrl, 'utf8');

    const result = await runText(journeyText, example.catalog);
    const code = generateTest({
      journeyPath: journeyUrl.pathname,
      catalogPath: catalogUrl.pathname,
      outPath: generatedUrl.pathname,
      testName: `journey: ${result.meta.journey}`,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(result.gaps, []);
    assert.equal(code, expected);

    await execFileAsync(process.execPath, ['--test', example.runPath], {
      cwd: new URL('..', import.meta.url),
    });
  });
}

test('vending example exposes missing args as a gap', async () => {
  const journeyText = await readFile(new URL('../examples/vending/journey.md', import.meta.url), 'utf8');
  const withoutDispenseArgs = journeyText.replace('  dispense: { args: ["cola"] }\n', '');

  const result = await runText(withoutDispenseArgs, vendingCatalog);

  assert.equal(result.ok, false);
  assert.deepEqual(result.gaps, [
    { nodeId: 'dispense', entryKey: 'dispense', kind: 'hole', reason: "node 'dispense' requires at least 1 arg(s)" },
  ]);
});
