---
name: principle-build-the-lever
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"build-the-lever\" — For repeated edits or nontrivial verification, look for a reusable transformation or check instead of performing opaque manual steps. Invoke explicitly with /principle-build-the-lever."
---

# /principle-build-the-lever

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

For repeated edits or nontrivial verification, look for a reusable transformation or check instead of performing opaque manual steps. Start on a small representative sample, inspect its diff or output, then expand only when authorized. Leave a reviewer a reproducible input and expected result. Use existing project facilities; this principle does not authorize downloading or executing a tool.

Full context: [design.md](../pstack/references/principles/design.md#build-the-lever).
