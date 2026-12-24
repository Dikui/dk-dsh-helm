---
name: ketchup
disable-model-invocation: true
user-invocable: true
description: Catch the user up since their last relevant message with what changed, what is in flight and decisions needing input. Invoke explicitly with /ketchup.
---

# /ketchup

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Catch the user up **since their last relevant message**, not since the beginning of the project. Read that slice, list what actually changed and what is still in flight. For each waiting decision give the options, recommendation, relevant evidence and consequence of waiting so the user can decide from the reply alone. If nothing needs them, say so. A small diagram is useful only when it reduces reading.

Full context: [understand.md](../pstack/references/helpers/understand.md#ketchup).
