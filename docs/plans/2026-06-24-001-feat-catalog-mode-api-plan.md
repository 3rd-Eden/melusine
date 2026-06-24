---
title: "feat: Replace Target API with catalog mode"
type: feat
date: 2026-06-24
origin: docs/brainstorms/2026-06-24-catalog-mode-api-requirements.md
---

# feat: Replace Target API with catalog mode

## Summary

This plan replaces Melusine's renderer-oriented `Target` API with catalog mode: reusable `task(...)` and `scorer(...)` entries, direct journey execution, CLI validation/testing, generated Node wrapper tests, and project-local scaffolding. It keeps the handwritten Mermaid parser and structural graph validation as the base while moving user-owned work from traversal/rendering code into reusable project functions.

---

## Problem Frame

The current API asks every integration author to resolve graph nodes and render a complete test artifact. That puts traversal-aware boilerplate on the user even though Melusine already owns graph structure, branch ordering, diagnostics, deterministic planning, and gap aggregation.

The catalog model narrows the user-owned surface to reusable project capabilities. Mermaid node ids compose those capabilities into journeys, while Melusine validates the composition, executes tasks and scorers, reports gaps, and produces generated wrappers that call the same runner as direct execution.

---

## Requirements

**Catalog Authoring**

- R1. Melusine provides public `task(...)` and `scorer(...)` helpers for reusable catalog entries.
- R2. A catalog module can be reused by multiple journey files without duplicating task or scorer definitions.
- R3. A graph node id resolves to a catalog entry with the same name by default.
- R4. Frontmatter configures a catalog entry for one graph with args, aliases, and compatible options; it does not define reusable task or scorer code.
- R5. Task return values are stored in execution context by default under the node id.
- R6. A task can define a default storage alias, and frontmatter `as` overrides that alias for one graph.
- R7. Catalog functions receive one object containing at least `args`, `context`, `meta`, `node`, and previous execution state.

**Graph Semantics**

- R8. Process nodes expect tasks.
- R9. Decision nodes expect scorers used as branch predicates.
- R10. Terminal outcome nodes expect scorers, except the unique start terminal can perform setup-like task behavior.
- R11. A shape/catalog role mismatch follows Mermaid shape, not catalog wrapper role.
- R12. Every completed start-to-terminal path must include at least one scorer by default.
- R13. Counting decision scorers toward the path-scorer rule is configurable, with strict outcome-scorer coverage as the default.

**Scoring**

- R14. Scorers are catalog-owned and domain-specific; Melusine must not infer correctness from labels or shapes.
- R15. Melusine normalizes scorer returns into one result model for boolean pass/fail, structured pass/fail, and numeric score results.
- R16. Boolean scorer returns map directly to pass/fail.
- R17. Structured scorer returns can include `pass`, `message`, `actual`, and `expected`.
- R18. Numeric scorer returns use `threshold`, defaulting to `1` when omitted.
- R19. Scorers are documented as inspection-oriented and preferably side-effect free, but Melusine does not pretend to enforce purity.

**Execution And Output**

- R20. `melusine test` is the primary command for direct execution.
- R21. Direct execution walks the graph, calls catalog entries, stores task outputs, runs scorers, and reports pass/fail with gaps.
- R22. Generated tests import Melusine and the catalog, reference the journey file, and call the same runner used by direct execution.
- R23. Generated tests must not inline arbitrary user catalog functions.
- R24. The CLI validates missing catalog entries and role mismatches when a catalog is provided.
- R25. Unresolved catalog references or missing required input surface as gaps or errors; they must not become passing results.

**Scaffolding**

- R26. `melusine init` creates a project-local starter, not a standalone toy demo.
- R27. The starter includes a catalog file, an example journey file, and package scripts for validation and testing.
- R28. The starter demonstrates `task(...)`, `scorer(...)`, context reuse, frontmatter args, and `as` aliases with minimal boilerplate.

**Compatibility**

- R29. The old public `Target.resolve` and `Target.render` model is removed from the intended public API.
- R30. The README and examples present catalog mode as the only main path.

---

## Key Technical Decisions

- KTD1. Catalog mode replaces `Target`, not wraps it: the package should stop exporting `Target`, `Resolution`, and `WalkPlan` as the main public integration model so new users do not learn the old renderer seam.
- KTD2. Mermaid shape determines role expectation: catalog wrappers carry role metadata, but validation should treat process, decision, start terminal, and outcome terminal shapes as authoritative.
- KTD3. The direct runner is the source of truth: CLI `test`, generated wrapper tests, and library execution should call the same catalog runner so behavior cannot drift between direct and generated paths.
- KTD4. Frontmatter remains per-journey configuration: node id is the default catalog key, `use` overrides the catalog key for one graph, `as` controls context storage, and `args` or options are passed to the reusable catalog entry.
- KTD5. Decision scorer results control traversal, not global pass/fail: terminal outcome scorers decide test success, while decision scorers select the next branch and may count toward coverage only when configured.
- KTD6. Gaps are first-class failed outcomes: missing catalog entries, missing required input, and explicit unresolved catalog states must be visible in `gaps[]` and in CLI/generated test reports.
- KTD7. Generated tests stay small and Node-native: because Node does not natively import Markdown as text without a loader, wrappers should reference the journey file and read it at runtime rather than inlining chart text or catalog function source.

---

## High-Level Technical Design

```mermaid
flowchart TB
  journey["Journey markdown"] --> parse["parse()"]
  parse --> structural["Structural graph validation"]
  catalog["ESM catalog module"] --> catalogValidation["Catalog validation"]
  structural --> catalogValidation
  catalogValidation --> runner["Shared catalog runner"]
  runner --> direct["melusine test / library run"]
  runner --> result["Run result: diagnostics, gaps, task outputs, scorer results"]
  generator["melusine compile"] --> wrapper["Generated node:test wrapper"]
  wrapper --> runner
```

The runner should keep two distinct passes:

- A planning/validation pass maps nodes to catalog entries, checks role expectations, analyzes every start-to-terminal path for required scorer coverage, and prepares deterministic diagnostics and gaps.
- An execution pass follows the graph from the start node, runs tasks, stores task outputs into context, normalizes scorer results, and chooses decision branches in source order using the existing `yes`/`no` convention with deterministic fallback to ordered arms.

---

## Scope Boundaries

### In Scope

- Replace the public integration model with reusable ESM JavaScript catalog entries.
- Add direct journey execution through the library and CLI.
- Generate thin Node test wrappers around the direct runner.
- Add `melusine init` scaffolding for an existing JS/Node project.
- Rewrite examples, README content, and generated type declarations around catalog mode.

### Deferred to Follow-Up Work

- Non-JS catalogs.
- Full assertion-suite APIs beyond normalized scorer results.
- Label-based or AI-inferred catalog matching.
- Rich UI, trace database, watch mode, or Evalite-style result persistence.
- Custom Markdown import loaders for generated tests.

### Outside This Product's Identity

- Host application imports or hard-coded action vocabulary inside core library code.
- Test-framework-specific output in the core runner, except the generated wrapper's use of built-in `node:test`.
- Fabricated assertions from node labels, shapes, or branch names.

---

## System-Wide Impact

This is a breaking public API change. It affects exported types, generated declarations, CLI flags, examples, README guidance, package scripts, and every test that currently imports or asserts the `Target` model.

The parser and structural validator remain foundational modules. Existing parser behavior should be preserved unless catalog execution requires additional diagnostics layered after parsing.

---

## Risks & Dependencies

- **Public API churn:** Removing `Target` will invalidate current docs and tests. The implementation should update all public surfaces in the same change so package consumers see one coherent model.
- **Branch semantics ambiguity:** Direct execution needs a documented mapping from decision scorer pass/fail to outgoing Mermaid branch labels. The plan uses `yes`/`no` with source-order fallback because that matches current examples and keeps v1 deterministic.
- **Generated wrapper portability:** Wrappers should avoid nonstandard Markdown imports and use Node built-ins to read the journey file.
- **Type declaration quality:** JSDoc typedefs must be rich enough for generated `.d.ts` files to expose catalog entries, run results, scorer results, gaps, diagnostics, and CLI-facing options.
- **Dependency budget:** `yaml` remains the only runtime dependency. All runner, generation, and scaffold behavior must use Node built-ins or dev-only tools.

---

## Acceptance Examples

- AE1. A `createCheckout` task node returns a checkout object; later entries can read it from context under `createCheckout` or the frontmatter `as` alias.
- AE2. A completed path containing only tasks fails strict validation because it can execute code without checking an outcome.
- AE3. A scorer returning `{ score: 0.8, message: "close match" }` without a threshold normalizes to threshold `1` and does not pass.
- AE4. A generated wrapper imports the catalog and calls Melusine's runner instead of copying catalog function source into the generated file.
- AE5. Running `melusine init` in a JS/Node project creates a useful starter catalog, journey, and scripts without requiring a separate toy app.

---

## Implementation Units

### U1. Public Catalog Model

- **Goal:** Add the public catalog primitives, result types, and generated declarations that replace the old `Target` API.
- **Requirements:** R1-R7, R14-R19, R29.
- **Dependencies:** None.
- **Files:** `src/types.js`, `src/index.js`, `src/catalog.js`, `test/catalog.test.js`, `test/package.test.js`, `tsconfig.json`.
- **Approach:** Define `task(...)` and `scorer(...)` wrappers with role metadata, optional default storage alias, optional required-input metadata, and a shared call context shape. Add scorer result normalization for boolean, structured pass/fail, and numeric score outputs. Treat malformed wrapper definitions or malformed scorer returns as programmer errors.
- **Patterns to follow:** Keep `// @ts-check` and JSDoc typedefs as in `src/types.js`; keep TypeScript as a dev-only declaration generator.
- **Test scenarios:**
  - Creating a task wrapper stores role metadata and preserves the original function.
  - Creating a scorer wrapper stores role metadata and normalizes boolean, structured, number, and score-object returns.
  - Numeric scorer output without an explicit threshold uses `1` and fails below `1`.
  - Invalid scorer output throws as a programmer error instead of becoming a diagnostic.
  - `dist/index.d.ts` exports catalog-mode types and no longer exports the old `Target` integration model.
- **Verification:** Generated declarations describe the catalog API from JSDoc, and `yaml` remains the only runtime dependency.

### U2. Catalog Validation And Path Coverage

- **Goal:** Validate catalog references, node role expectations, required input, and scorer coverage after structural graph validation.
- **Requirements:** R3-R13, R24-R25, AE2.
- **Dependencies:** U1.
- **Files:** `src/validate.js`, `src/catalog.js`, `src/walk.js`, `test/catalog-validation.test.js`, `test/parse.test.js`.
- **Approach:** Keep existing structural diagnostics intact, then add catalog-aware validation when a catalog is supplied. Resolve each node to a catalog key from node id or frontmatter `use`, validate the expected role from Mermaid shape, allow the unique start terminal to use setup-like task behavior, and require outcome scorers on every completed path by default. Preserve deterministic source order for diagnostics and path analysis.
- **Patterns to follow:** Build on the existing `incomingByNode(...)` and `outgoingByNode(...)` helpers rather than duplicating graph traversal.
- **Test scenarios:**
  - A process node mapped to a scorer reports a role mismatch.
  - A decision node mapped to a task reports a role mismatch.
  - A non-start terminal mapped to a task reports a role mismatch.
  - The unique start terminal can run a task and be included as the first executed step.
  - A path with only tasks fails strict scorer coverage.
  - The option that counts decision scorers toward coverage changes coverage validation without changing default strictness.
  - Missing catalog entries and missing required frontmatter input produce deterministic diagnostics or gaps.
- **Verification:** Structural parse tests keep passing, and catalog validation reports author-facing diagnostics rather than throwing for malformed charts or missing entries.

### U3. Direct Catalog Runner

- **Goal:** Execute journeys directly against a catalog and return deterministic run results with context, scorer outcomes, diagnostics, and gaps.
- **Requirements:** R5-R7, R14-R21, R25, AE1, AE3.
- **Dependencies:** U1, U2.
- **Files:** `src/run.js`, `src/compile.js`, `src/walk.js`, `src/index.js`, `test/run.test.js`, `test/invariant.test.js`, `test/compile.test.js`, `test/helpers.js`.
- **Approach:** Introduce a shared runner that short-circuits structural or catalog validation errors, executes the start terminal and process tasks in graph order, stores task returns into context by node id or alias, runs decision scorers as branch predicates, and runs terminal scorers as outcome assertions. Keep gap collection stable and depth-first for reachable unresolved nodes.
- **Patterns to follow:** Preserve the current compile short-circuit behavior from `src/compile.js` and the stable branch ordering behavior currently covered in `test/walk.test.js`.
- **Test scenarios:**
  - Task return values are available to later entries through context by node id.
  - Frontmatter `as` overrides a task's default alias for one journey.
  - Catalog functions receive args, context, meta, node, and previous execution state.
  - A decision scorer chooses the expected branch and preserves source-order fallback.
  - A terminal scorer failure makes the run fail with normalized result details.
  - Missing catalog entries on reachable nodes produce gaps and cannot become passing results.
  - Parse errors short-circuit before any catalog function is called.
  - Running the same deterministic journey and catalog twice returns byte-stable JSON/reportable result data.
- **Verification:** Direct library execution can prove the checkout/context reuse case without generated code.

### U4. CLI Redesign And Generated Wrappers

- **Goal:** Make `melusine test` the primary direct-execution path and make `melusine compile` generate a thin wrapper around the same runner.
- **Requirements:** R20-R25, AE4.
- **Dependencies:** U1, U2, U3.
- **Files:** `src/cli.js`, `src/generate.js`, `test/cli.test.js`, `test/generate.test.js`, `package.json`.
- **Approach:** Replace `--target` loading with `--catalog` loading while retaining named export support for ESM modules. Let `validate` run structural-only by default and catalog-aware when a catalog is provided. Let `test` execute the journey directly, print diagnostics/gaps/scorer failures, and exit non-zero for validation errors, gaps, or failed terminal scorers. Let `compile` write a small `node:test` wrapper that reads the journey file, imports the catalog, and calls the shared runner.
- **Patterns to follow:** Reuse the existing CLI argument parser shape in `src/cli.js`, but update command semantics instead of preserving target-specific behavior.
- **Test scenarios:**
  - `melusine validate <journey>` succeeds without a catalog for structurally valid charts.
  - `melusine validate <journey> --catalog <catalog>` catches missing entries and role mismatches.
  - `melusine test <journey> --catalog <catalog>` runs directly and exits zero only when required scorers pass and no gaps exist.
  - `melusine test` exits non-zero and reports gaps for an unresolved reachable node.
  - `melusine compile` writes a wrapper that contains a runner call and does not contain catalog function source.
  - A generated wrapper run with `node --test` matches direct execution behavior.
- **Verification:** CLI tests cover direct execution, JSON or human-readable validation output, generated wrapper output, and failure exit codes.

### U5. Project Starter Scaffold

- **Goal:** Add `melusine init` so new users get a project-local catalog and journey without writing boilerplate from scratch.
- **Requirements:** R26-R28, AE5.
- **Dependencies:** U1, U4.
- **Files:** `src/cli.js`, `src/scaffold.js`, `test/init.test.js`, `README.md`.
- **Approach:** Create a minimal catalog file, a starter journey under a journeys folder, and package scripts for validation and direct testing in the user's project. Refuse to overwrite existing files unless an explicit overwrite path is implemented and tested. Keep starter code generic and project-local, not tied to the repository's toy examples.
- **Patterns to follow:** Keep the scaffold in plain ESM JavaScript with JSDoc comments and no runtime dependencies beyond package core.
- **Test scenarios:**
  - Running init in a temp project creates the starter catalog and journey.
  - The starter demonstrates a task return reused by a later scorer through context.
  - The starter demonstrates frontmatter args and `as` aliasing.
  - Init adds package scripts when a package manifest exists.
  - Init reports conflicts instead of overwriting existing files.
- **Verification:** A temp project created by the init test can run its generated validation and test scripts.

### U6. Documentation, Examples, And Old API Removal

- **Goal:** Present catalog mode as the only main path and remove target-mode examples, docs, and type expectations.
- **Requirements:** R22-R30, AE1-AE5.
- **Dependencies:** U1, U2, U3, U4, U5.
- **Files:** `README.md`, `SPEC.md`, `examples/README.md`, `examples/onboarding/README.md`, `examples/onboarding/journey.md`, `examples/onboarding/catalog.js`, `examples/onboarding/generated/onboarding.test.mjs`, `examples/vending/README.md`, `examples/vending/journey.md`, `examples/vending/catalog.js`, `examples/vending/generated/vending.test.mjs`, `examples/order-fulfillment/README.md`, `examples/order-fulfillment/journey.md`, `examples/order-fulfillment/catalog.js`, `examples/order-fulfillment/generated/order-fulfillment.test.mjs`, `test/example.test.js`, `test/package.test.js`.
- **Approach:** Rewrite the README around installation, `melusine init`, catalog authoring, Mermaid flowchart links, frontmatter config, direct testing, wrapper generation, and gaps. Convert the examples from target modules to catalog modules while preserving varied complexity. Update `SPEC.md` or add a superseding section so it no longer conflicts with the catalog API. Remove target-specific helpers and assertions from tests.
- **Patterns to follow:** Keep examples standalone and framework-agnostic outside their toy systems under `examples/`.
- **Test scenarios:**
  - Each example direct-runs through the catalog runner.
  - Each generated example wrapper is byte-identical to the committed generated file.
  - Each committed generated wrapper runs with `node --test`.
  - The vending missing-binding scenario produces a gap and a failing report rather than a silent pass.
  - Package tests confirm catalog exports and the runtime dependency budget.
- **Verification:** README commands match the implemented CLI, examples are runnable from a clean install, and no public docs teach `Target.resolve` or `Target.render`.

---

## Documentation / Operational Notes

- Update `README.md` before publishing so installation, CLI setup, Mermaid chart authoring, frontmatter usage, catalog authoring, and generated wrappers are discoverable without reading tests.
- Regenerate `dist/*.d.ts` from JSDoc after public API changes and decide whether to keep committed declarations based on the existing packaging approach.
- Keep `npm test` as the final repository verification path and keep `npm run build` as declaration generation.

---

## Sources / Research

- Origin requirements: `docs/brainstorms/2026-06-24-catalog-mode-api-requirements.md`.
- Current target-mode implementation: `src/types.js`, `src/walk.js`, `src/compile.js`, `src/cli.js`, `README.md`, `examples/shared/node-test-target.js`.
- Project constraints: `AGENTS.md`, `package.json`, `tsconfig.json`.
- External reference from the earlier naming/eval discussion: Evalite's quickstart separates task execution and scoring, and its scorer guide shows reusable scorer definitions with score metadata. Melusine should borrow the reusable scorer idea, not Evalite's per-eval file model, UI, persistence, or dependencies.
  - https://www.evalite.dev/quickstart/
  - https://www.evalite.dev/guides/scorers
