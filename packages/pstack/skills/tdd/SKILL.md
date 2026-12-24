---
name: tdd
disable-model-invocation: true
user-invocable: true
description: Drive a fix or feature from a failing public behavioral test seam to minimal green and verified refactor. Invoke explicitly with /tdd.
---

# /tdd

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Use a cheap public test seam for an ordinary regression or when the user asks for test-first development. Express the visible failure, run it on the unchanged implementation and confirm it fails for the intended reason, not a broken fixture. Make the minimum fix, run the same check to green, then refactor and rerun adjacent affected tests. If only an expensive environment can demonstrate the behavior, say so and agree on the real verification surface rather than inventing a mock proof.

Full context: [verify.md](../pstack/references/helpers/verify.md#tdd).
