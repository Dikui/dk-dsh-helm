---
name: reframe
disable-model-invocation: true
user-invocable: true
description: Map a design to primary-source verified domain vocabulary ranked by the decisions each term changes. Invoke explicitly with /reframe.
---

# /reframe

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Start from the user's description and artifacts. If two mechanisms fit, give the observable difference before choosing a term. Rank the terms by the decisions they change: for each, explain it plainly, point to the part of the user's design it names, and give one concrete question the user can now ask.

Verify a primary source for each core term: open the actual project documentation, paper or implementation and locate an example that uses the term **in this sense**. Cite that passage or symbol; a search snippet, repeated definition or merely similar design is not evidence of usage. If no permitted source confirms the usage, omit the term or label it a proposed analogy, not industry convention. For neighboring fields, state what transfers and where the analogy breaks. End by rewriting the user's description in the verified vocabulary without changing its scope.

Full context: [understand.md](../pstack/references/helpers/understand.md#reframe).
