# Melusine Catalog Mode Spec

Melusine is a standalone npm package that runs human-readable Mermaid flowchart journeys as tests. The package owns graph structure: Markdown parsing, Mermaid subset parsing, structural validation, catalog validation, deterministic traversal, branch selection, context passing, scoring, diagnostics, and gap aggregation.

Users own project meaning through reusable ESM JavaScript catalog entries created with `task(...)` and `scorer(...)`.

## Package Rules

- Source is plain ESM JavaScript with `// @ts-check` and JSDoc.
- Generated `.d.ts` files come from TypeScript as a dev-only declaration generator.
- Node target is `>=20`.
- `yaml` is the only runtime dependency.
- The Mermaid parser is handwritten.

## Journey Input

A journey is Markdown with optional YAML frontmatter and the first Mermaid fence.

````markdown
---
journey: vending-purchase
nodes:
  start: { as: machine }
  insert: { args: [150] }
  dispense: { args: ["cola"] }
---

```mermaid
graph TD
  start(["Start"]) --> insert
  insert["Insert coins"] --> enough
  enough{"Enough credit?"}
  enough -->|yes| dispense
  enough -->|no| fail
  dispense["Dispense cola"] --> gotCola
  gotCola(["Got cola"])
  fail(["Insufficient credit"])
```
````

Frontmatter rules:

- `nodes` is keyed by Mermaid node id.
- `use` points a node to a different catalog key.
- `args` becomes the catalog call's positional args.
- `as` chooses where a task result is stored in execution context.
- Extra fields become `config.options`.
- Frontmatter outside `nodes` becomes `meta`.

## Supported Mermaid Subset

- Headers: `graph TD`, `graph LR`, `flowchart TD`, `flowchart LR`.
- Process nodes: `id["label"]` or `id[label]`.
- Decision nodes: `id{"label"}` or `id{label}`.
- Terminal nodes: `id(["label"])` or `id([label])`.
- Edges: `A --> B` and `A -->|label| B`.
- Comments beginning with `%%` and blank lines are ignored.
- Unsupported edge operators produce warnings and are ignored.
- Bare node references default to process nodes with an info diagnostic.

Structural errors are diagnostics, not thrown exceptions.

## Catalog Semantics

```js
import { scorer, task } from 'melusine';

export default {
  start: task(() => new Subject(), { as: 'subject' }),
  act: task(({ context, args }) => context.subject.act(args[0]), { requiredArgs: 1 }),
  done: scorer(({ context }) => context.subject.done === true),
};
```

Role rules:

- The unique start terminal expects a task.
- Process nodes expect tasks.
- Decision nodes expect scorers.
- Non-start terminal nodes expect scorers.
- Mermaid shape wins over catalog wrapper role.

Catalog functions receive one object containing:

- `args`
- `context`
- `meta`
- `node`
- `previous`
- `config`
- `key`

Task return values are stored in context under `frontmatter.as`, then task default `as`, then node id.

## Scoring

Scorers are project-owned. Melusine does not infer correctness from labels or shapes.

Accepted scorer returns:

- `undefined` for assertion functions that complete successfully without a return value
- `boolean`
- `{ pass, message?, actual?, expected? }`
- `{ ok, message?, actual?, expected? }` where `ok` is a boolean and neither `pass` nor `score` is present
- `number`
- `{ score, threshold?, message?, actual?, expected? }`

Numeric score results pass when `score >= threshold`. The default threshold is `1`.

The standalone `runScorer(fn, { threshold }?)` and journey runner use the same execution and normalization. A scorer may be synchronous or asynchronous. `runScorer` resolves to one of four outcomes:

- `passed` with the normalized `result`.
- `assertion_failure` with a failed `result` and a `diagnostic`. Node `AssertionError` instances produce failed scores with their message, actual value, and expected value.
- `execution_error` with the thrown `error` and a `diagnostic` for other callback exceptions.
- `gap` with a returned `todo` or `hole` signal.

Malformed scorer returns reject with a `TypeError`. In a journey, score outcomes appear in `scores[]`. Execution errors stop traversal and appear in `errors[]`.

Decision scorer pass/fail selects a branch. `yes` and `no` labels are preferred; source order is the deterministic fallback. Outcome scorers determine whether the journey passes.

By default, every completed start-to-terminal path must include an outcome scorer. Counting decision scorers for this rule is configurable.

## Gaps

Unresolved work must stay visible.

- `todo(reason)` marks known unfinished project work.
- `hole(reason)` marks missing human-supplied input.
- Missing required args or options create holes.

Gaps make a run fail and are returned in `gaps[]`. They must not become passing assertions.

## CLI

- `melusine validate <journey.md> [--catalog <catalog.js>]`
- `melusine test <journey.md> --catalog <catalog.js>`
- `melusine compile <journey.md> --catalog <catalog.js> --out <file>`
- `melusine init`

`test` is the primary command and executes directly. `compile` writes a thin `node:test` wrapper that imports Melusine and the catalog, reads the journey file, and calls the same runner. Generated tests must not inline catalog function source.

## Public API

Core exports:

- `parse`
- `task`
- `scorer`
- `todo`
- `hole`
- `run`
- `runText`
- `runScorer`
- `formatRunFailure`
- `generateTest`

Renderer hooks are not part of the catalog-mode public API.
