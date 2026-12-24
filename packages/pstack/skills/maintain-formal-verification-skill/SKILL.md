---
name: maintain-formal-verification-skill
disable-model-invocation: true
user-invocable: true
description: Reconcile an existing formal model with code changes since the last sync revision without weakening invariants. Invoke explicitly with /maintain-formal-verification-skill.
---

# /maintain-formal-verification-skill

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

From the last confirmed sync revision, read changes to the covered code, including moved functions and new writers. Record the **old model's** result before editing. Classify no effect, model drift, intended promise change (cite evidence), or possible code defect. Update the model from the code, not to produce green; never weaken a property silently. Recheck at the stated bounds; distinguish a stale description from a current property failure by tracing model-to-code correspondence. Report in sync / updated / bug / blocked, assumptions and sensitivity evidence. Do not advance the sync marker for a blocked check or mix product fixes into model maintenance.

Full context: [verify.md](../pstack/references/helpers/verify.md#maintain-formal-verification-skill).
