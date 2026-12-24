---
name: no-comments
disable-model-invocation: true
user-invocable: true
description: Run a comment-only review (comment-sicko) to strip restated narration while preserving the 5 exempt comment categories. Invoke explicitly with /no-comments.
---

# /no-comments

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

For any subagent delegation or independent reviewer role, read [role briefs and worker contract](../pstack/references/roles.md) first and start every delegated worker brief with the resolved adapter and contract paths.

Use a [comment-only reviewer](../pstack/references/roles.md) on the relevant diff. Separate restated code and stale history from reasons the code cannot express. For a claimed invariant, ask whether a type, test or meaningful name could enforce it. Consider removals individually; preserve legal notices, public API contracts, tool directives and essential safety rationale. Verify changes truly affect commentary only; structural improvements need their own scope.

Full context: [craft.md](../pstack/references/helpers/craft.md#no-comments).
