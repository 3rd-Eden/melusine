# Onboarding Example

This is the simplest example: one start task, three process tasks, and one outcome scorer.

Files:

- `journey.md` defines the Mermaid flow.
- `catalog.js` creates and reuses an `OnboardingSession`.
- `onboarding-session.mjs` is the toy system under test.
- `generated/onboarding.test.mjs` is the generated wrapper.

Run it:

```sh
node src/cli.js test examples/onboarding/journey.md --catalog examples/onboarding/catalog.js
```
