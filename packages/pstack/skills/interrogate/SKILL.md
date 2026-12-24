---
name: interrogate
disable-model-invocation: true
user-invocable: true
description: Stress-test a design or correctness claim from distinct falsification perspectives with behavior checks and root-cause deduplication. Invoke explicitly with /interrogate.
---

# /interrogate

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

For any subagent delegation or independent reviewer role, read [role briefs and worker contract](../pstack/references/roles.md) first and start every delegated worker brief with the resolved adapter and contract paths.

For an ordinary design or correctness claim, write down what would falsify it. Give independent reviewers distinct perspectives such as data shape, caller assumptions and ordinary edge conditions. Require a source citation and a safe discriminating behavior check for each functional claim. A separate verifier checks disputed findings; deduplicate by root cause and report confirmed, refuted and unverified counts. No product edits in the review. Security concerns receive defensive source review and mitigation recommendations only, not testing for exploitation or vulnerability reproduction.

Full context: [design-review.md](../pstack/references/helpers/design-review.md#interrogate).
