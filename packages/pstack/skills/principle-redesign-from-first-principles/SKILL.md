---
name: principle-redesign-from-first-principles
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"redesign-from-first-principles\" — When a new requirement arrives, sketch the design as if the requirement had existed from day one. Invoke explicitly with /principle-redesign-from-first-principles."
---

# /principle-redesign-from-first-principles

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

When a new requirement arrives, sketch the design as if the requirement had existed from day one. Compare that shape with another flag or wrapper on the old design. Choose the smallest honest path to the coherent end state, accounting for real compatibility obligations; do not preserve workarounds merely because they exist.

Full context: [design.md](../pstack/references/principles/design.md#redesign-from-first-principles).
