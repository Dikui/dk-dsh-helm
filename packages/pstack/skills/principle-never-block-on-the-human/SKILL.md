---
name: principle-never-block-on-the-human
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"never-block-on-the-human\" — Within a clear grant, do the reversible work that can settle a question: trace an existing invariant or compare two local examples rather than asking the user to guess. Invoke explicitly with /principle-never-block-on-the-human."
---

# /principle-never-block-on-the-human

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Within a clear grant, do the reversible work that can settle a question: trace an existing invariant or compare two local examples rather than asking the user to guess. State the assumption and result so they can correct it. Stop for preference, ambiguity with material consequences, missing access, new scope or any required approval. Reversibility is **not** permission.

Full context: [evidence.md](../pstack/references/principles/evidence.md#never-block-on-the-human).
