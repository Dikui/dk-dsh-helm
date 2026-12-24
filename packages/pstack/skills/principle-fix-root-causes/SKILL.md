---
name: principle-fix-root-causes
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"fix-root-causes\" — Trace the symptom back to the first point where a valid input becomes wrong. Invoke explicitly with /principle-fix-root-causes."
---

# /principle-fix-root-causes

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Trace the symptom back to the first point where a valid input becomes wrong. Distinguish a legitimate boundary condition from an invalid state created upstream. Guard the former; fix the latter at its source and preserve the regression case. If multiple explanations remain, get the next distinguishing observation instead of adding defensive special cases everywhere.

Full context: [evidence.md](../pstack/references/principles/evidence.md#fix-root-causes).
