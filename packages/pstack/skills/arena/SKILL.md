---
name: arena
disable-model-invocation: true
user-invocable: true
description: Run blind competing implementations against a frozen task and rubric, cross-judge, and graft only proven stronger parts. Invoke explicitly with /arena.
---

# /arena

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

For any subagent delegation or independent reviewer role, read [role briefs and worker contract](../pstack/references/roles.md) first and start every delegated worker brief with the resolved adapter and contract paths.

Use for a **single deliverable with competing shapes**. Freeze the task, shared acceptance check and a private judging rubric of 3–6 gradeable criteria. Give at least two independent runners the same task and grounding, but not the judging rubric or each other's output. Launch them together with distinct output locations. If fewer than two return usable candidates, report the dropout: a single draft is not a comparison.

After submission use one read-only cross-judge from another vendor if the adapter's eligible pool allows it. Give the judge path labels, complete candidates and the rubric, not the runners' identities or the lead's choice. The lead reads and grades every candidate separately; resolve disagreements from evidence. Pick one coherent base, graft only specific stronger parts and re-run the shared check on the synthesis. Report the base, grafts, rejections, dropouts, judge verdict (or why skipped) and measured result. Reframe wildly divergent candidates instead of averaging them.

Full context: [design-review.md](../pstack/references/helpers/design-review.md#arena).
