---
name: figure-it-out
disable-model-invocation: true
user-invocable: true
description: Design a custom hypothesis-driven workflow with early-fail checks, owners and stop rules for cross-cutting tasks. Invoke explicitly with /figure-it-out.
---

# /figure-it-out

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

For any subagent delegation or independent reviewer role, read [role briefs and worker contract](../pstack/references/roles.md) first and start every delegated worker brief with the resolved adapter and contract paths.

Use when no narrow route settles a large cross-cutting task. Design the workflow before assigning code: name the outcome, observable predicate, scope, risk, and work that can fail early. Scale rigor to the stakes. Prove the measurement method first, isolate distinct hypotheses, give each unit an owner and stop rule, and record decisions as evidence arrives. Revisit the plan when a hypothesis fails. The lead audits outputs and verifies the original whole-task predicate before claiming success.

Full context: [operate.md](../pstack/references/helpers/operate.md#figure-it-out).
