---
name: principle-boundary-discipline
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"boundary-discipline\" — Find where data changes trust or representation: configuration, network, storage, CLI or framework boundary. Invoke explicitly with /principle-boundary-discipline."
---

# /principle-boundary-discipline

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

Find where data changes trust or representation: configuration, network, storage, CLI or framework boundary. Validate or decode there, preserve a useful error, then pass a typed domain value to pure interior logic. Keep authorization where it is enforced; data validation is not proof of authorization. Avoid repeated internal guards for impossible states.

Full context: [architecture.md](../pstack/references/principles/architecture.md#boundary-discipline).
