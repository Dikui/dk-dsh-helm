---
name: principle-explain-the-number
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"explain-the-number\" — Before using a speedup or score, state what it measures and what limits it. Invoke explicitly with /principle-explain-the-number."
---

# /principle-explain-the-number

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Before using a speedup or score, state what it measures and what limits it. Count successful work, check errors and physical bounds, profile outside the measurement, and compare repeated equivalent runs. A fast answer that skipped the work is not a win. If the mechanism or variance remains unknown, report the number as provisional. See [benchmark-checklist](../pstack/references/helpers/verify.md#benchmark-checklist).

Full context: [evidence.md](../pstack/references/principles/evidence.md#explain-the-number).
