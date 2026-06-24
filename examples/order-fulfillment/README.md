# Order Fulfillment Example

This example shows nested decisions: stock, payment, and fulfillment speed.

Files:

- `journey.md` defines the Mermaid flow and setup args.
- `catalog.js` exposes reusable order tasks and scorers.
- `order-workflow.mjs` is the toy system under test.
- `generated/order-fulfillment.test.mjs` is the generated wrapper.

Run it:

```sh
node src/cli.js test examples/order-fulfillment/journey.md --catalog examples/order-fulfillment/catalog.js
```
