---
name: principle-model-the-domain
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"model-the-domain\" — If several files branch on the same valid combinations, draw the states, events and ownership once. Invoke explicitly with /principle-model-the-domain."
---

# /principle-model-the-domain

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

If several files branch on the same valid combinations, draw the states, events and ownership once. Choose a representation that expresses them: a tagged state machine for transitions, a registry for keyed variants, a table for fixed facts, a reducer for event-driven state. Walk a normal and a forbidden transition; consumers should not need another copy of the rules.

Full context: [architecture.md](../pstack/references/principles/architecture.md#model-the-domain).
