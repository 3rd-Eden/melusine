# melusine

`melusine` runs Mermaid journey charts as tests.

You write:

1. A Markdown file with YAML frontmatter and a Mermaid flowchart.
2. A reusable JavaScript catalog with `task(...)` and `scorer(...)` functions.

Melusine parses the chart, validates the graph, runs the catalog functions in graph order, passes task results through context, records gaps, and reports whether the journey passed.

## Install

```sh
npm install --save-dev melusine
```

For this repository:

```sh
npm install
npm test
```

## Start a Project

Create starter files in an existing JS/Node project:

```sh
npx melusine init
```

This creates:

- `melusine.catalog.js`
- `journeys/example.journey.md`
- `melusine:validate` and `melusine:test` package scripts when `package.json` exists

Run the starter:

```sh
npm run melusine:validate
npm run melusine:test
```

## Build a Journey

Save this as `checkout.journey.md`:

````markdown
---
journey: checkout-happy-path
nodes:
  start:
    as: checkout
  addItem:
    args: ["book", 1]
  pay:
    args: ["card"]
---

# Checkout happy path

```mermaid
graph TD
  start(["Customer opens checkout"]) --> addItem
  addItem["Add item"] --> payable
  payable{"Cart is payable?"}
  payable -->|yes| pay
  payable -->|no| blocked
  pay["Pay"] --> paid
  paid(["Order paid"])
  blocked(["Payment blocked"])
```
````

GitHub and GitLab can render Mermaid diagrams in Markdown. Useful Mermaid links:

- [Mermaid docs](https://mermaid.js.org/)
- [Flowchart syntax](https://mermaid.js.org/syntax/flowchart.html)
- [Syntax reference](https://mermaid.js.org/intro/syntax-reference.html)

## Write a Catalog

Save this as `checkout.catalog.js`:

```js
import { scorer, task } from 'melusine';
import { Checkout } from './checkout.js';

export default {
  start: task(() => new Checkout(), { as: 'checkout' }),

  addItem: task(({ args, context }) => {
    context.checkout.addItem(args[0], args[1]);
  }, { requiredArgs: 2 }),

  payable: scorer(({ context }) => context.checkout.total > 0),

  pay: task(({ args, context }) => {
    context.checkout.pay(args[0]);
  }, { requiredArgs: 1 }),

  paid: scorer(({ context }) => ({
    pass: context.checkout.status === 'paid',
    actual: context.checkout.status,
    expected: 'paid',
    message: 'checkout should be paid',
  })),

  blocked: scorer(() => ({
    pass: false,
    message: 'checkout should have been payable',
  })),
};
```

Catalog entries are reusable. Multiple journey files can reference the same `addItem`, `pay`, and `paid` entries by node id.

## Frontmatter

Frontmatter is the YAML block at the top of the journey file.

```yaml
---
journey: checkout-happy-path
nodes:
  start:
    as: checkout
  addItem:
    args: ["book", 1]
  alternateAdd:
    use: addItem
    args: ["pen", 2]
---
```

`nodes` is keyed by Mermaid node id.

- `args` becomes `input.args` for the catalog function.
- `as` stores a task result under that context key.
- `use` points one node at a different catalog key.
- Extra fields become `input.config.options`.

Everything outside `nodes` becomes `input.meta`.

## Graph Rules

Use a Mermaid `graph` or `flowchart` block:

```mermaid
graph TD
  start(["Start"]) --> step
  step["Do something"] --> decision
  decision{"Choose?"}
  decision -->|yes| done
  decision -->|no| failed
  done(["Done"])
  failed(["Failed"])
```

Supported in v1:

| Shape | Example | Meaning |
| --- | --- | --- |
| Terminal | `start(["Start"])` | Start or final outcome |
| Process | `step["Do something"]` | Task |
| Decision | `ok{"Ready?"}` | Branch scorer |
| Edge | `A --> B` | Next node |
| Labeled edge | `A -->|yes| B` | Decision branch |

Rules:

- There must be one start node: a terminal with no incoming edges.
- Process nodes must map to tasks.
- Decision nodes must map to scorers.
- Final terminal nodes must map to scorers.
- Every completed path needs an outcome scorer by default.
- Branches cannot merge back together in v1.
- Only `-->` edges are supported.

## CLI

```sh
melusine validate <journey.md> [--catalog <catalog.js>] [--export <name>] [--json]
melusine test <journey.md> --catalog <catalog.js> [--export <name>] [--json]
melusine compile <journey.md> --catalog <catalog.js> [--export <name>] --out <file>
melusine init [--force]
```

Common workflow:

```sh
npx melusine validate checkout.journey.md --catalog checkout.catalog.js
npx melusine test checkout.journey.md --catalog checkout.catalog.js
npx melusine compile checkout.journey.md --catalog checkout.catalog.js --out checkout.test.mjs
node --test checkout.test.mjs
```

`test` runs the journey directly. `compile` writes a small `node:test` wrapper that reads the journey file, imports the catalog, and calls the same runner.

## Library API

```js
import { parse, runText, scorer, task } from 'melusine';

const result = await runText(markdown, catalog);
```

Important exports:

- `task(fn, options)` defines a reusable action.
- `scorer(fn, options)` defines a reusable check.
- `runText(text, catalog)` parses and executes a journey.
- `runScorer(fn, options)` executes a single check with the same scoring rules as a journey.
- `parse(text)` returns the graph, frontmatter, and diagnostics.
- `generateTest(options)` creates a generated wrapper string.

Scorers can return:

```js
true
false
undefined
{ pass: true, message: 'ok', actual, expected }
{ ok: false, message: 'missing receipt' }
0.8
{ score: 0.8, threshold: 0.7 }
```

Numeric scores pass when `score >= threshold`. The default threshold is `1`.
Returning `undefined` passes, so a function can call `node:assert` and finish without an explicit return. An `ok` verdict must be a boolean and used without `pass` or `score`.

### Running a scorer directly

```js
import assert from 'node:assert/strict';
import { runScorer } from 'melusine';

const outcome = await runScorer(() => {
  assert.equal(actualReceipt, expectedReceipt);
});
```

The callback can be synchronous or asynchronous. Pass a default numeric threshold with `runScorer(fn, { threshold })`.

| `outcome` | Fields | Meaning |
|---|---|---|
| `passed` | `result` | The normalized score passed. |
| `assertion_failure` | `result`, `diagnostic` | The normalized score failed or the callback threw a Node `AssertionError`. |
| `execution_error` | `error`, `diagnostic` | The callback threw or rejected. `error` holds the original value. |
| `gap` | `gap` | The callback returned `todo(reason)` or `hole(reason)`. |

A failed Node assertion preserves its message, actual value, and expected value in the score. Invalid return shapes reject with a `TypeError`.

## Examples

The `examples/` directory has complete runnable examples:

- `examples/onboarding/` shows a linear flow.
- `examples/vending/` shows one decision branch.
- `examples/order-fulfillment/` shows nested decisions.

Run all examples:

```sh
npm run generate:examples
node --test examples/*/generated/*.test.mjs
```

## Gaps

A catalog entry can return `todo(reason)` or `hole(reason)`. Melusine also creates a `hole` when a required arg or option is missing.

Gaps make the run fail and appear in `result.gaps`. They are never converted into passing assertions.
