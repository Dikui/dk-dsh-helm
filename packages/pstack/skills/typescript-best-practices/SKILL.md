---
name: typescript-best-practices
disable-model-invocation: true
user-invocable: true
description: Enforce schema-derived domain types, unknown boundary parsing, tagged unions and exhaustive narrowing in TypeScript. Invoke explicitly with /typescript-best-practices.
---

# /typescript-best-practices

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Start from the actual public value shape. Parse external data from `unknown`; derive domain types from the authoritative schema and use tagged unions for variants. Preserve useful inference, use exhaustive narrowing and return explicit error shapes at boundaries. Broaden a type only when the new value is legitimate. Before using a cast, non-null assertion or broad escape type, show where the invariant was established or change the model. Check the caller-visible behavior as well as type checking.

Full context: [craft.md](../pstack/references/helpers/craft.md#typescript-best-practices).
