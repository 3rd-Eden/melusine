# AGENTS.md

## Project Goal

Build `melusine`, a standalone npm package that runs a human-readable Mermaid flowchart journey as a test artifact. The package owns graph structure, catalog validation, traversal, branching, diagnostics, deterministic execution, scoring normalization, and gap aggregation. Callers own project meaning through reusable `task(...)` and `scorer(...)` catalog entries.

The source of truth for product behavior is `SPEC.md`. When implementation details conflict with this file, follow the current user instruction first, then `SPEC.md`.

## Non-Negotiable Design Rules

- Keep the library framework-agnostic. Do not add host application imports, hard-coded action vocabularies, or test-framework-specific output to core library code.
- Preserve the honesty invariant. A reachable `todo` or `hole` must always appear in `gaps[]`; unresolved nodes must never disappear or become passing assertions.
- Keep output deterministic. Identical input and a deterministic catalog must produce byte-identical run results and generated wrappers.
- Return diagnostics for malformed author input. Throw only for programmer errors such as malformed catalog definitions or scorer returns.
- Keep the Mermaid parser handwritten. Do not introduce a Mermaid/parser runtime dependency.

## Language And Package Rules

- Write package source and tests in plain ESM JavaScript, not TypeScript-authored `.ts` files.
- Use `// @ts-check` and JSDoc typedefs/comments for public and important internal shapes.
- Generate consumer type declarations from JSDoc with TypeScript as a dev-only tool.
- Keep `yaml` as the only runtime dependency.
- Target Node `>=20`.

## Expected Layout

- `src/index.js` exports the public API.
- `src/types.js` contains JSDoc typedefs for the public API.
- `src/parse.js`, `src/validate.js`, `src/walk.js`, and `src/compile.js` contain the core library.
- `examples/` proves integration without any host app, using toy catalogs and toy systems under test.
- `test/` uses the built-in `node --test` runner.

## Testing Expectations

Before considering implementation complete, run:

```sh
npm test
```

The test suite should cover parser behavior, every required diagnostic code, deterministic execution, branch ordering, gap collection, malformed catalog/scorer throwing, exact generated example output, and execution of generated tests with `node --test`.

## Git Hygiene

- Do not commit dependency folders, coverage output, local OS files, or package-manager log files.
- Treat generated declaration files in `dist/` as part of the packaging decision: include them if the publish flow depends on committed declarations, otherwise ensure `npm run build` runs before packing.
- Do not stage or commit unrelated user or agent changes.
- Keep changes scoped to the compiler package and its examples/tests unless the user explicitly requests broader repository work.
