---
journey: vending-purchase
nodes:
  start:    { as: machine }
  insert:   { args: [150] }
  dispense: { args: ["cola"] }
---

# Vending purchase journey

```mermaid
graph TD
  start(["Customer approaches with $1.50"]) --> insert
  insert["Insert coins"] --> enough
  enough{"Enough credit for cola?"}
  enough -->|yes| dispense
  enough -->|no| fail
  dispense["Dispense cola"] --> gotCola
  gotCola(["Got cola"])
  fail(["Insufficient credit"])
```
