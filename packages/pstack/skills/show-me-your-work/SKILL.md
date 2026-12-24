---
name: show-me-your-work
disable-model-invocation: true
user-invocable: true
description: Maintain an append-only decision and evidence trail reconciled against the final revision at handoff. Invoke explicitly with /show-me-your-work.
---

# /show-me-your-work

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

For work someone will review later, keep a concise append-only decision trail. A simple row is `time | phase | decision | why | evidence | result`. Include start revision and run boundary, alternatives rejected, negative findings, checks and next action. Use pointers to authorized artifacts rather than copying sensitive logs. Correct a mistake by adding a new row. At handoff reconcile each material claim with the actual revision/output; distinguish a plan from an observed result. Keep the trail local by default; committing or sharing it is a separate decision. No upstream logging script is needed.

Full context: [operate.md](../pstack/references/helpers/operate.md#show-me-your-work).
