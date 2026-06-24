---
journey: order-fulfillment-nested
nodes:
  start:
    args: [{ stock: 2, paymentApproved: true, expedited: false }]
    as: order
  reserve: { args: ["SKU-42"] }
---

# Order fulfillment journey

```mermaid
graph TD
  start(["Order received"]) --> stock
  stock{"Stock available?"}
  stock -->|yes| reserve
  stock -->|no| outOfStock
  reserve["Reserve inventory"] --> payment
  payment{"Payment approved?"}
  payment -->|yes| capture
  payment -->|no| paymentDeclined
  capture["Capture payment"] --> expedite
  expedite{"Expedite requested?"}
  expedite -->|yes| express
  expedite -->|no| standard
  express["Schedule express fulfillment"] --> expressReady
  standard["Schedule standard fulfillment"] --> standardReady
  outOfStock(["Out of stock"])
  paymentDeclined(["Payment declined"])
  expressReady(["Express fulfillment ready"])
  standardReady(["Standard fulfillment ready"])
```
