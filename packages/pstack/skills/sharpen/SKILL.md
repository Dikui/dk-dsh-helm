---
name: sharpen
disable-model-invocation: true
user-invocable: true
description: Rewrite a task prompt around expert checks, primary inputs, concrete methods and an independent verification predicate. Invoke explicitly with /sharpen.
---

# /sharpen

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Deepen the same task: identify what an expert would check that is missing, the least-digested primary inputs, the specific methods and an independent way to tell whether the result is right. Rewrite the prompt around those four things without adding unrelated scope. Route experiment-settled choices to a prototype; leave preference and policy decisions with the user.

Full context: [understand.md](../pstack/references/helpers/understand.md#sharpen).
