---
name: principle-encode-lessons-in-structure
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"encode-lessons-in-structure\" — When the same correction recurs, locate the earliest enforceable boundary. Invoke explicitly with /principle-encode-lessons-in-structure."
---

# /principle-encode-lessons-in-structure

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

When the same correction recurs, locate the earliest enforceable boundary. Prefer a type, invariant or actionable lint to another paragraph of guidance. Show that the check rejects a known ordinary mistake, accepts the valid case and helps the reader fix it. Keep prose only for the part a structural check cannot express.

Full context: [evidence.md](../pstack/references/principles/evidence.md#encode-lessons-in-structure).
