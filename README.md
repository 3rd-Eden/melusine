# Melusine

![Melusine. A crowned mermaid with turquoise and coral tails floats above the yes and no branches of a flowchart.](./assets/header.png)

**Run a Mermaid flowchart in Markdown as a test.** When a customer journey changes, edit the diagram once. Your team reviews it in a pull request and Node.js runs it in CI.

Melusine follows the arrows and calls the JavaScript actions and checks you assign to each step. Missing inputs and unfinished steps fail the run and show up in the report.

## Try it at the vending machine

Mélusine wants a cola. The machine charges 125 cents. What happens when she’s a quarter short?

![With 150 cents, Mélusine gets a cola and the test passes. With 100 cents, the machine refuses the sale and the test fails.](./assets/vending.gif "Two runs of the vending example with one input changed")

Use Node.js 20 or later and a POSIX shell. Start in an empty directory. These commands create an ES module project and copy the vending example into it. Only run catalogs you trust.

```sh
npm init -y
npm pkg set type=module
npm install --save-dev melusine
cp -R node_modules/melusine/examples/vending ./vending
node node_modules/melusine/src/cli.js test \
    vending/journey.md -c vending/catalog.js
```

The first run prints `passed: vending/journey.md`. In `vending/journey.md`, find `args: [150]` under `insert`. Try each value below and repeat the last command.

| `[150]` | `[100]` | `[]` |
| :---: | :---: | :---: |
| [<img src="./assets/melusine-cola.png" width="104" alt="Mélusine toasts you with her cola">](./assets/melusine-cola.png) | [<img src="./assets/melusine-short.png" width="104" alt="Mélusine stares at her last coin">](./assets/melusine-short.png) | [<img src="./assets/melusine-gap.png" width="104" alt="Mélusine wonders how much to insert">](./assets/melusine-gap.png) |
| **Pass**<br>Cheers! | **Fail**<br>25¢ short. | **Gap**<br>How much? |

With 100 cents, the machine takes the **no** branch. The test still expects a cola, so the final check fails.

```text
failed scorer [fail]: expected enough credit for cola
```

With an empty argument list, Melusine stops at `insert` and reports a missing input. It never reaches the decision. Both a failed check and a gap exit with code 1.

Restore `[150]` before you continue. The amount comes from the YAML at the top of the file. Changing the diagram label alone has no effect on the credit.

<details>
<summary>Why does the example call the CLI file directly?</summary>

In version 0.2.0, `npx melusine` can exit with code 0 without running the command when npm links the executable through a symlink. This also affects scripts that call `melusine`. The examples here use Node to call the installed file directly. Check for the expected output before you trust a passing run.

</details>

## How a chart becomes a test

This excerpt from the [vending journey](./examples/vending/journey.md) shows the two paths after you insert the coins.

```mermaid
flowchart LR
  insert["Insert coins"] --> enough{"Enough credit for cola?"}
  enough -->|yes| dispense["Dispense cola"]
  enough -->|no| fail(["Insufficient credit"])
  dispense --> gotCola(["Got cola"])
```

Each node ID selects an entry in the [catalog](./examples/vending/catalog.js). A **task** does work. A **scorer** answers a question. The `enough` scorer checks whether `context.machine.credit >= 125`.

A decision selects a path. The final scorer decides whether that path met your expectation. A **no** branch could pass if the test expected the machine to refuse the purchase. Each run follows one path. To exercise another path, change the input or the system under test.

## Write your own journey

Save this as `checkout.md`. Melusine reads the first Mermaid block. The optional YAML frontmatter supplies values to the steps.

````markdown
---
journey: checkout
nodes:
  addItem:
    args: ["book", 2]
---

```mermaid
flowchart TD
  start(["Open cart"]) --> addItem["Add books"]
  addItem --> ready{"Two books in the cart?"}
  ready -->|yes| total(["Check the total"])
  ready -->|no| blocked(["Wrong quantity"])
```
````

Save the matching catalog as `checkout.mjs`. This example uses a small cart in memory. You can replace its tasks with calls to your application and reuse the catalog across journeys.

```js
import { scorer, task } from 'melusine';

export default {
  start: task(() => new Map(), { as: 'cart' }),

  addItem: task(({ args, context }) => {
    const [item, quantity] = args;
    context.cart.set(item, quantity);
  }, { requiredArgs: 2 }),

  ready: scorer(({ context }) => context.cart.get('book') === 2),

  total: scorer(({ context }) => {
    const total = context.cart.get('book') * 12;
    return { pass: total === 24, actual: total, expected: 24 };
  }),

  blocked: scorer(() => ({ pass: false, message: 'expected two books' })),
};
```

Run the test. Expect `passed: checkout.md`.

```sh
node node_modules/melusine/src/cli.js test checkout.md -c checkout.mjs
```

### Make missing work visible

Remove the quantity so the arguments read `args: ["book"]`. The task requires two arguments. Melusine stops before it runs `addItem` and reports the missing input.

```text
gap hole [addItem]: node 'addItem' requires at least 2 arg(s)
```

Restore the quantity for the next examples. Use `hole(reason)` for missing input or `todo(reason)` for unfinished work. Return either from a task or scorer to fail the run and record the reason in `gaps`.

<details>
<summary>Configure task inputs, shared context and reusable steps</summary>

Each catalog function receives one object with `args`, `context`, `meta`, `node`, `previous`, `config` and `key`. Functions can be synchronous or asynchronous.

In the YAML `nodes` mapping, use the Mermaid node ID as the key. For example, another journey can call the same `addItem` task under a different ID.

```yaml
nodes:
  addPen:
    use: addItem
    args: ["pen", 1]
```

- `use` selects a catalog entry. It defaults to the node ID.
- `args` supplies the array of arguments.
- `as` sets the key for a task's return value in `context`. A node setting takes priority over the task's `as` option. Otherwise Melusine uses the node ID.
- Other node fields appear in `config.options`. Other top-level YAML fields appear in `meta`.
- `requiredArgs` sets the minimum argument count. `requiredOptions` lists required option names. A missing value creates a hole.

</details>

<details>
<summary>Supported Mermaid syntax and graph validation</summary>

Use a [Mermaid flowchart](https://mermaid.js.org/syntax/flowchart.html) with `graph TD`, `graph LR`, `flowchart TD` or `flowchart LR`. Melusine supports a subset of the flowchart syntax.

| Shape | Syntax | Catalog entry |
| --- | --- | --- |
| Start | `start(["Open cart"])` | Task |
| Process | `addItem["Add books"]` | Task |
| Decision | `ready{"Two books?"}` | Scorer that selects a branch |
| Final outcome | `total(["Total is correct"])` | Scorer that checks the outcome |

Use one start terminal with no incoming edges. Use `A --> B` for a step and labeled arrows such as `A -->|yes| B` for branches. Only decisions can split the path. Loops and merges are unsupported. Declare each shape explicitly. A bare node defaults to a process.

Use `yes` and `no` for a decision. If the matching label is absent, a passing score selects the first edge and a failing score selects the second if available. Each completed path needs an outcome scorer by default. The API option `countDecisionScorers` lets a decision satisfy this check.

</details>

## Run it in CI

Use `validate` to check the chart and its catalog before execution. Use `test --json` for a machine-readable report.

```sh
node node_modules/melusine/src/cli.js validate checkout.md -c checkout.mjs
node node_modules/melusine/src/cli.js test checkout.md -c checkout.mjs --json
```

Look for `ok`, `diagnostics`, `gaps`, `errors` and `scores`. The decision score includes the selected branch. A failed run also includes `failure`. A failed test or validation exits with code 1.

For Node's built-in test runner, generate a wrapper once. It reads the Markdown and imports the catalog on every run. Edit the journey and run the test again without regenerating the wrapper.

```sh
node node_modules/melusine/src/cli.js compile checkout.md -c checkout.mjs -o checkout.test.mjs
node --test checkout.test.mjs
```

<details>
<summary>CLI options and starter files</summary>

| Command | Options |
| --- | --- |
| `validate <journey.md>` | Optional `--catalog <file>` and `--json`. Omit the catalog to check the graph alone. |
| `test <journey.md>` | Requires `--catalog <file>`. Use `--json` for the report. |
| `compile <journey.md>` | Requires `--catalog <file>` and `--out <file>`. This writes the wrapper to the output path. |
| `init` | Creates `melusine.catalog.js` and `journeys/example.journey.md`. Use `--force` to replace existing starter files. |

`-c` means `--catalog` and `-o` means `--out`. When you supply a catalog, Melusine loads its default export or its named `catalog` export. Use `--export <name>` to choose another export.

In an ES module project, `node node_modules/melusine/src/cli.js init` also sets the `melusine:validate` and `melusine:test` scripts if `package.json` exists. This replaces any scripts with those names.

**Starter limitation in 0.2.0.** The generated chart has a `start` node without a matching catalog entry. Add `start: task(() => ({})),` inside the generated catalog's default export. To check the starter, run the following commands directly.

```sh
node node_modules/melusine/src/cli.js validate journeys/example.journey.md -c melusine.catalog.js
node node_modules/melusine/src/cli.js test journeys/example.journey.md -c melusine.catalog.js
```

</details>

## JavaScript API

Use `runText` to run the same checkout journey from an ES module. Save this as `run.mjs` and run `node run.mjs`.

```js
import { readFile } from 'node:fs/promises';
import { formatRunFailure, runText } from 'melusine';
import catalog from './checkout.mjs';

const text = await readFile('checkout.md', 'utf8');
const result = await runText(text, catalog);
if (!result.ok) throw new Error(formatRunFailure(result));
console.log(result.scores.map(step => step.node.id).join(' → '));
```

The output is `ready → total`. The result also contains the journey metadata, shared context and executed steps. Melusine includes TypeScript declarations.

<details>
<summary>Run a scorer independently and interpret the result</summary>

A scorer can check a value outside a journey. This ES module example prints `passed`.

```js
import assert from 'node:assert/strict';
import { runScorer } from 'melusine';

const receipt = { total: 24 };
const outcome = await runScorer(() => {
  assert.equal(receipt.total, 24);
});
console.log(outcome.outcome);
```

Scorers can return a boolean, `{ pass: true }`, `{ ok: false }` or a numeric score. Use `ok` only with a boolean and without `pass` or `score`. A function that completes with `undefined` passes. This supports assertion functions.

Numeric scores pass at or above the threshold, which defaults to 1. Set it on the scorer, pass `{ threshold: 0.7 }` as the second argument to `runScorer` or return `{ score: 0.8, threshold: 0.7 }`. A result can include `message`, `actual` and `expected`.

| Outcome | What you get |
| --- | --- |
| `passed` | The normalized `result`. |
| `assertion_failure` | A failed `result` and a `diagnostic`. Node assertion failures preserve the message, actual value and expected value. |
| `execution_error` | The original `error` and a `diagnostic` if the callback throws another error or rejects. |
| `gap` | The `gap` returned by `todo` or `hole`. |

Malformed scorer returns reject with a `TypeError`.

</details>

<details>
<summary>Parse, validate and generate tests from code</summary>

Use `parse(text)` to get the graph, bindings, metadata and diagnostics. Pass the graph, bindings and catalog to `validateCatalog`. Use `run(parsed, catalog)` to execute an existing parse result. Structural problems appear as diagnostics. Invalid catalog definitions can throw.

`generateTest(options)` returns the wrapper source. Supply `journeyPath`, `catalogPath` and `outPath` so the imports resolve from the wrapper. The library exports `compile` and `compileText` as aliases of `run` and `runText`. The CLI `compile` command writes a file.

</details>

## Examples and support

Explore [onboarding](./examples/onboarding/) for a linear path, [vending](./examples/vending/) for a single decision and [order fulfillment](./examples/order-fulfillment/) for nested decisions.

The examples above target [Melusine 0.2.0](https://www.npmjs.com/package/melusine/v/0.2.0). See the [specification](./SPEC.md), [report an issue](https://github.com/3rd-Eden/melusine/issues) or read the [contributing guide](./CONTRIBUTING.md).

**Why Melusine?** The diagrams are written in Mermaid. We named the package after [Mélusine](https://en.wikipedia.org/wiki/Melusine), a mermaid from European folklore.
