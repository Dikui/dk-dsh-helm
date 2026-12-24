---
name: principle-foundational-thinking
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"foundational-thinking\" — Before writing control flow, sketch the structure that should make the common case obvious. Invoke explicitly with /principle-foundational-thinking."
---

# /principle-foundational-thinking

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Before writing control flow, sketch the structure that should make the common case obvious. Name who owns each piece of state, who may mutate it and what independent actors would share. Verify the foundation with one real caller before building features on it; repeated downstream special cases suggest the structure is wrong.

Full context: [design.md](../pstack/references/principles/design.md#foundational-thinking).
