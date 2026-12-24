---
name: architect
disable-model-invocation: true
user-invocable: true
description: Trace affected systems and compare two concrete architectural shapes by state ownership, boundaries and caller surface. Invoke explicitly with /architect.
---

# /architect

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Trace every system the change touches. Sketch two shapes with concrete data types, signatures, module boundaries and a real caller. Compare which shape gives each piece of state one owner, each operation one obvious path and callers the least knowledge. Revisit the design if implementers need repeated workarounds. For a consequential fork, use an arena instead of letting the first sketch become the decision.

Full context: [design-review.md](../pstack/references/helpers/design-review.md#architect).
