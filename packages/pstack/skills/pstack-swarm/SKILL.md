---
name: pstack-swarm
disable-model-invocation: true
user-invocable: true
description: Fan out independent observation lanes with an explicit stopping rule and PASS/ISSUES/BLOCKED ledger (Pstack leaf skill for upstream swarm). Invoke explicitly with /pstack-swarm.
---

# /pstack-swarm

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step. (Upstream Pstack leaf skill `swarm`, exposed as `/pstack-swarm` in DSH so `/swarm` remains unambiguous for Swarm team sessions.)

For any subagent delegation or independent reviewer role, read [role briefs and worker contract](../pstack/references/roles.md) first and start every delegated worker brief with the resolved adapter and contract paths.

Use when the answer needs **many observations**, not competing designs merged into one. Declare mode up front: cover distinct lanes, race to a single checkable result, or compare and rank every result. State the stopping rule (all lanes vs first verified pass), input revision, evidence format and each worker's ownership. Independent samples must really be independent; don't call repeated copies of one run coverage. Drain or safely stop remaining owned work, check the receipts, identify gaps and return one ledger with PASS / ISSUES / BLOCKED per lane. A partial sample cannot certify an entire surface.

Full context: [design-review.md](../pstack/references/helpers/design-review.md#swarm).
