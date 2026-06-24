---
date: 2026-06-24
topic: catalog-mode-api
---

# Catalog Mode API Requirements

## Summary

Melusine should replace the low-level `Target` model with a reusable JS/Node catalog model. Users define `task(...)` and `scorer(...)` functions once, Mermaid graph node ids reference those catalog entries across journey files, and Melusine owns traversal, context passing, direct test execution, scoring, reporting, and generated wrapper tests.

---

## Problem Frame

The current API asks users to implement both node resolution and plan rendering. That makes every integration author write traversal-aware rendering code before they can get useful tests, even though Melusine already has enough graph structure to provide common defaults.

The new model should make the user-owned part smaller and more reusable: expose project capabilities as a catalog, then let charts compose those capabilities into journey tests.

---

## Key Decisions

- **Catalog-first reuse.** Catalog entries are reusable project capabilities, not per-graph snippets.
- **Function wrappers.** Entries use `task(...)` and `scorer(...)` wrappers so metadata can live with each reusable function.
- **Node id resolution.** Mermaid node ids are the default catalog keys.
- **Shape wins.** Mermaid shape determines whether a node expects a task, decision scorer, or outcome scorer.
- **Direct testing first.** `melusine test` runs journeys directly; generated tests are wrapper artifacts around the same runner.
- **JS/Node v1.** Catalogs are ESM JavaScript modules in v1.

---

## Requirements

**Catalog Authoring**

- R1. Melusine provides public `task(...)` and `scorer(...)` helpers for defining reusable catalog entries.
- R2. A catalog module can be reused by multiple journey files without duplicating task or scorer definitions.
- R3. A graph node id resolves to a catalog entry with the same name by default.
- R4. Frontmatter configures a catalog entry for one graph with args, aliases, and compatible options; it does not define the reusable task or scorer.
- R5. Task return values are stored in execution context by default under the node id.
- R6. A task can define a default storage alias, and frontmatter `as` overrides that alias for one graph.
- R7. Catalog functions receive one object containing at least `args`, `context`, `meta`, `node`, and previous execution state.

**Graph Semantics**

- R8. Process nodes expect tasks.
- R9. Decision nodes expect scorers used as branch predicates.
- R10. Terminal outcome nodes expect scorers, except the unique start terminal can perform setup-like task behavior.
- R11. A shape/catalog role mismatch follows Mermaid shape, not catalog wrapper role.
- R12. Every completed start-to-terminal path must include at least one scorer by default.
- R13. Counting decision scorers toward the path-scorer rule is configurable; the default remains outcome-scorer strictness.

**Scoring**

- R14. Scorers are catalog-owned and domain-specific; Melusine must not infer correctness from labels or shapes.
- R15. Melusine normalizes scorer returns into one result model that can represent boolean pass/fail, structured pass/fail, and numeric score results.
- R16. Boolean scorer returns map directly to pass/fail.
- R17. Structured scorer returns can include `pass`, `message`, `actual`, and `expected`.
- R18. Numeric scorer returns use `threshold`, defaulting to `1` when omitted.
- R19. Scorers are documented as inspection-oriented and preferably side-effect free, but Melusine does not pretend to enforce purity.

**Execution And Output**

- R20. `melusine test` is the primary command for direct execution.
- R21. Direct execution walks the graph, calls catalog entries, stores task outputs, runs scorers, and reports pass/fail with gaps.
- R22. Generated tests import Melusine, the journey file, and the catalog, then call the same runner used by direct execution.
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

## Key Flows

- F1. New project setup
  - **Trigger:** A user runs `melusine init` inside an existing JS/Node project.
  - **Steps:** Melusine creates a starter catalog, a starter journey, and package scripts.
  - **Outcome:** The user can run the starter journey without writing plan rendering code.

- F2. Direct journey test
  - **Trigger:** A user runs `melusine test <journey.md> --catalog <catalog.js>`.
  - **Steps:** Melusine parses the journey, validates graph and catalog references, executes tasks and scorers, and reports results.
  - **Outcome:** The CLI exits successfully only when graph validation passes, required catalog entries exist, and required scorers pass.

- F3. Generated wrapper test
  - **Trigger:** A user requests a generated test artifact.
  - **Steps:** Melusine writes a small test file that imports the journey, catalog, and Melusine runner.
  - **Outcome:** Running the generated test exercises the same behavior as direct execution.

---

## Acceptance Examples

- AE1. **Covers R1-R7.** Given a catalog entry `createCheckout: task(...)` and a graph node `createCheckout["Create checkout"]`, when the node runs and returns a checkout instance, then later catalog entries can read that instance from context under `createCheckout` or the frontmatter `as` alias.

- AE2. **Covers R8-R13.** Given a completed graph path with only task nodes and no outcome scorer, when the user validates with strict defaults, then validation fails because the path can run code without checking an outcome.

- AE3. **Covers R14-R19.** Given a scorer that returns `{ score: 0.8, message: "close match" }`, when no threshold is specified, then Melusine treats the threshold as `1` and the score does not pass.

- AE4. **Covers R20-R25.** Given a generated wrapper test, when it runs, then it imports the catalog and calls the Melusine runner instead of copying catalog function source into the generated file.

- AE5. **Covers R26-R28.** Given a project without Melusine files, when the user runs `melusine init`, then the created starter is useful in that project and does not require copying a separate toy application.

---

## Scope Boundaries

- Full assertion-suite APIs are out of scope. Melusine normalizes scorer results and renders/report failures.
- Non-JS catalogs are out of scope for v1.
- Label-based or AI-inferred catalog matching is out of scope.
- Inlining catalog function code into generated tests is out of scope.
- The low-level renderer-oriented `Target` API is not part of the new public model.

---

## Dependencies And Assumptions

- V1 catalogs are ESM JavaScript modules.
- Graph node ids are treated as executable contract names.
- Existing CLI and parser behavior provide the starting point for validation and chart traversal.
- Existing examples will need to be rewritten around catalog entries rather than reusable render targets.

---

## Sources

- `README.md` currently documents user-authored `Target` modules with `resolve` and `render`.
- `src/types.js` currently exposes the `Target`, `Resolution`, and `WalkPlan` public types.
- `src/walk.js` currently resolves nodes through `target.resolve(...)`.
- `src/compile.js` currently renders output through `target.render(...)`.
- `examples/shared/node-test-target.js` currently shows the boilerplate Melusine should absorb by default.
