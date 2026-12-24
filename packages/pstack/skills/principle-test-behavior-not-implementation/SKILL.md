---
name: principle-test-behavior-not-implementation
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"test-behavior-not-implementation\" — Write down what the caller should experience, including relevant errors and persistent effects. Invoke explicitly with /principle-test-behavior-not-implementation."
---

# /principle-test-behavior-not-implementation

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Write down what the caller should experience, including relevant errors and persistent effects. Drive a public boundary, assert that outcome and retain a case that would fail for the wrong behavior. A test should survive a private function rename or equivalent refactor. Assert a particular internal sequence only when it is itself a contract, such as observable ordering.

Full context: [evidence.md](../pstack/references/principles/evidence.md#test-behavior-not-implementation).
