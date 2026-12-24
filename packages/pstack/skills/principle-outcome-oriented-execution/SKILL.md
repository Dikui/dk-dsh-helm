---
name: principle-outcome-oriented-execution
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"outcome-oriented-execution\" — For an agreed migration, write down the final ownership model and the real deployment boundaries. Invoke explicitly with /principle-outcome-oriented-execution."
---

# /principle-outcome-oriented-execution

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

For an agreed migration, write down the final ownership model and the real deployment boundaries. Sequence checked units toward that target; reject temporary glue whose only purpose is preserving an intermediate shape nobody ships. If versions really coexist, record the compatibility window and the condition for retiring it instead of skipping it.

Full context: [design.md](../pstack/references/principles/design.md#outcome-oriented-execution).
