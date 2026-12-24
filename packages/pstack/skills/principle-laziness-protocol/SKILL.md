---
name: principle-laziness-protocol
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"laziness-protocol\" — When a small change grows layers, list the decisions being made. Invoke explicitly with /principle-laziness-protocol."
---

# /principle-laziness-protocol

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

When a small change grows layers, list the decisions being made. Move repeated decisions to a single owner and pass the result, not all inputs, to callers. Compare with deleting the unnecessary path. Prefer the smallest diff that meets the observed contract; fewer lines do not excuse a missing check.

Full context: [design.md](../pstack/references/principles/design.md#laziness-protocol).
