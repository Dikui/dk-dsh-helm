---
name: principle-separate-before-serializing-shared-state
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"separate-before-serializing-shared-state\" — When actors collide on a file, branch, key or object, ask first if they need the same mutable resource. Invoke explicitly with /principle-separate-before-serializing-shared-state."
---

# /principle-separate-before-serializing-shared-state

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

When actors collide on a file, branch, key or object, ask first if they need the same mutable resource. Give each actor its own output and combine at one owned boundary. If a single shared value is the real invariant, give it one structural writer or transaction with a clearly defined order. Verify the overlapping case; a convention that everyone waits is not serialization.

Full context: [architecture.md](../pstack/references/principles/architecture.md#separate-before-serializing-shared-state).
