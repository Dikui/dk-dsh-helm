---
name: principle-make-operations-idempotent
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"make-operations-idempotent\" — For a retryable lifecycle step, specify the desired end state and every partial prior state. Invoke explicitly with /principle-make-operations-idempotent."
---

# /principle-make-operations-idempotent

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

For a retryable lifecycle step, specify the desired end state and every partial prior state. Prefer “ensure the desired state” to “always add once more”; read current state or use a stable identity for a repeated operation. Exercise interrupted and repeated completion and check for duplicate effects. Idempotence does not authorize repeating an external write.

Full context: [architecture.md](../pstack/references/principles/architecture.md#make-operations-idempotent).
