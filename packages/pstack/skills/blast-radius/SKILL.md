---
name: blast-radius
disable-model-invocation: true
user-invocable: true
description: State the external safety predicate and verify callers, persisted formats and reverse dependencies outside the diff. Invoke explicitly with /blast-radius.
---

# /blast-radius

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Ask: “This change is safe for callers outside the diff **because what must remain true**?” State that predicate before looking for reassurance. Trace reverse dependencies, stored formats, configuration, indirect dispatch and other processes that share the affected contract. Find a concrete consumer most likely to contradict it. Check the real boundary on before/after versions where permitted; static references, mocks and a caller's opinion are weaker evidence. Report the safety predicate, affected consumers, strongest check, uncovered edges and confidence. No evidence for a consumer means unknown, not safe.

Full context: [design-review.md](../pstack/references/helpers/design-review.md#blast-radius).
