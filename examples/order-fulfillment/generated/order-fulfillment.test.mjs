import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { formatRunFailure, runText } from "melusine";
import * as catalogModule from "../catalog.js";

const catalog = (catalogModule.default ?? catalogModule.catalog);
const journeyUrl = new URL("../journey.md", import.meta.url);

test("journey: order-fulfillment-nested", async () => {
  assert.ok(catalog && typeof catalog === 'object', 'catalog module did not export a catalog object');
  const text = await readFile(journeyUrl, 'utf8');
  const result = await runText(text, catalog);
  assert.equal(result.ok, true, formatRunFailure(result));
});
