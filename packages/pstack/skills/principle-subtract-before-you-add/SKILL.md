---
name: principle-subtract-before-you-add
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"subtract-before-you-add\" — Before extending a layer, identify dead branches, duplicate conversions and unused stubs. Invoke explicitly with /principle-subtract-before-you-add."
---

# /principle-subtract-before-you-add

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Before extending a layer, identify dead branches, duplicate conversions and unused stubs. Verify they have no live contract or caller, remove them in a reviewable unit, then re-evaluate what still needs adding. A permission check or public compatibility path is not dead weight just because one caller doesn't use it.

Full context: [design.md](../pstack/references/principles/design.md#subtract-before-you-add).
