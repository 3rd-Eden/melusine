---
journey: onboarding-linear
nodes:
  start:   { as: session }
  collect: { args: ["ada@example.com"] }
  create:  { args: ["Analytical Engine"] }
---

# Onboarding journey

```mermaid
graph LR
  start(["Visitor opens signup"]) --> collect
  collect["Enter email"] --> verify
  verify["Verify email"] --> create
  create["Create workspace"] --> ready
  ready(["Workspace ready"])
```
