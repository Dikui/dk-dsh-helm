---
name: benchmark-checklist
disable-model-invocation: true
user-invocable: true
description: Audit performance numbers across limiter, tuning parity, physical bounds, errors, repeatability, relevance and work done. Invoke explicitly with /benchmark-checklist.
---

# /benchmark-checklist

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Before acting on a number, check seven things:

1. **Limiter:** profile separately from timing; explain why it is not twice as fast.
2. **Tuning parity:** same work, versions, settings and reasonable tuning for both arms.
3. **Physical bounds:** do back-of-envelope arithmetic on bytes, work and time; investigate impossible rates.
4. **Errors:** count failures and cancellations, don't time fast errors as successes.
5. **Repeatability:** alternate arm order, normally at least five runs each; report median and range.
6. **Relevance:** tie the input mix and end-to-end path to actual use. Label microbenchmarks as such.
7. **Work done:** validate correct outputs and completed work *inside* the interval, including deferred or async work. State cold/warm cache conditions.

For an unmet item, report its effect or withhold the conclusion. Don't round a noisy result into a win.

Full context: [verify.md](../pstack/references/helpers/verify.md#benchmark-checklist).
