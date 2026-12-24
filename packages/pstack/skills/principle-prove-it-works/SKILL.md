---
name: principle-prove-it-works
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"prove-it-works\" — State the claim, then check the actual artifact that could contradict it: read the resulting stored value, use the feature via its public input, inspect the integrated diff or compare before/after output. Invoke explicitly with /principle-prove-it-works."
---

# /principle-prove-it-works

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

State the claim, then check the actual artifact that could contradict it: read the resulting stored value, use the feature via its public input, inspect the integrated diff or compare before/after output. Record input, revision and observation. A successful build, planned check or worker report is not a substitute for the promised behavior.

Full context: [evidence.md](../pstack/references/principles/evidence.md#prove-it-works).
