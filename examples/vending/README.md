# Vending Example

This example shows a single decision scorer. The `enough` scorer selects the `yes` branch when the machine has enough credit.

Files:

- `journey.md` defines the Mermaid flow and item args.
- `catalog.js` exposes reusable vending tasks and scorers.
- `vending-machine.mjs` is the toy system under test.
- `generated/vending.test.mjs` is the generated wrapper.

Run it:

```sh
node src/cli.js test examples/vending/journey.md --catalog examples/vending/catalog.js
```
