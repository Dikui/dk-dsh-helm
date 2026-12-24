---
name: principle-sequence-verifiable-units
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"sequence-verifiable-units\" — For a sweep, migration or stacked delivery, choose units that each leave a meaningful checked state. Invoke explicitly with /principle-sequence-verifiable-units."
---

# /principle-sequence-verifiable-units

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

For a sweep, migration or stacked delivery, choose units that each leave a meaningful checked state. Order prerequisites first, demonstrate a failing regression before its repair, and verify each unit before moving to dependent work. Also test interactions at the end; a list of green slices is not by itself a green system.

Full context: [evidence.md](../pstack/references/principles/evidence.md#sequence-verifiable-units).
