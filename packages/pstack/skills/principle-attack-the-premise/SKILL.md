---
name: principle-attack-the-premise
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"attack-the-premise\" — If two proposed fixes fail the same gate and share an assumption, stop proposing variants. Invoke explicitly with /principle-attack-the-premise."
---

# /principle-attack-the-premise

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

If two proposed fixes fail the same gate and share an assumption, stop proposing variants. Write the assumption as a falsifiable statement and observe it directly. For example, check whether the slow path actually runs before tuning it again. Record the observation and retire the branch of hypotheses if it is false.

Full context: [design.md](../pstack/references/principles/design.md#attack-the-premise).
