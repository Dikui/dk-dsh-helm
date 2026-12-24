---
name: principle-type-system-discipline
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"type-system-discipline\" — Start at the authoritative schema. Invoke explicitly with /principle-type-system-discipline."
---

# /principle-type-system-discipline

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Start at the authoritative schema. Derive dependent shapes instead of duplicating them, distinguish semantic primitives with branded types where mix-ups matter, and use discriminated variants instead of incompatible optional flags. Parse unknown external data once and check every variant at consumers. A broad assertion or non-null cast does not prove the invariant.

Full context: [architecture.md](../pstack/references/principles/architecture.md#type-system-discipline).
