---
name: automate-me
disable-model-invocation: true
user-invocable: true
description: Draft a focused trigger-action-evidence personal workflow diff from authorized examples. Invoke explicitly with /automate-me.
---

# /automate-me

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Draft a personal mode only on request. Use examples the user supplied or explicitly authorized history, distinguish repeated preferences from one-off constraints, and phrase each rule as trigger → action → evidence. Compare against the current mode to avoid conflicting or redundant instructions. Show a focused proposed diff and exceptions; a preference cannot confer permissions. Editing or installing a personal skill requires its own authorization and a user-owned destination.

Full context: [operate.md](../pstack/references/helpers/operate.md#automate-me).
