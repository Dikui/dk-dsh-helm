---
name: principle-minimize-reader-load
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"minimize-reader-load\" — Take a concrete question (“who can change this value?”) and count the jumps and mutable facts needed to answer it. Invoke explicitly with /principle-minimize-reader-load."
---

# /principle-minimize-reader-load

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Take a concrete question (“who can change this value?”) and count the jumps and mutable facts needed to answer it. Collapse one-caller pass-throughs that hide no decision, narrow the lifetime of mutable state and colocate related decisions. Rewalk the question; shorter code that requires remembering more state is not an improvement.

Full context: [design.md](../pstack/references/principles/design.md#minimize-reader-load).
