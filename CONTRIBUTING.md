# Contributing to Melusine

Use Node.js 20 or later. From the repository root, install the development dependencies and run the test suite.

```sh
npm install
npm test
```

The test command first builds the TypeScript declarations in `dist/` from the JSDoc in `src/`. Use `npm run build` to regenerate the declarations on their own. Keep the implementation and tests in ESM JavaScript.

## Check the examples

Run these commands from the repository root. The first command rewrites the three generated test files. Review any changes before you commit them.

```sh
npm run generate:examples
node --test examples/*/generated/*.test.mjs
```

Keep generated wrappers small. They must read the journey and import the catalog when the test runs. A change to a journey must take effect without a new copy of its catalog code.

See the [specification](./SPEC.md) for the supported graph and scoring rules. Add a regression test for behavior changes. For deterministic catalogs, check that repeated runs and generated wrappers give identical results. A reachable `todo` or `hole` must stay visible in `gaps` and fail the run.

Use `npm pack --dry-run` to check the package contents. Check the CLI from an installed archive as well as from `src/cli.js`. An exit code of zero alone cannot prove that the command ran. Check the expected output or files.
