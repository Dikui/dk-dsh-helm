---
name: maintain-verification-skill
disable-model-invocation: true
user-invocable: true
description: Audit and update a project verification feature map against current code and a live end-to-end run. Invoke explicitly with /maintain-verification-skill.
---

# /maintain-verification-skill

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

For any subagent delegation or independent reviewer role, read [role briefs and worker contract](../pstack/references/roles.md) first and start every delegated worker brief with the resolved adapter and contract paths.

Take the existing feature map and current code revision as inputs. Assign independent source readers per feature to flag moved entry points, changed preconditions or missing branches. Have one owner drive the authorized app instance through every mapped feature so workers do not collide. Compare observed behavior with the map, classify stale documentation vs genuine product defect vs blocked proof. Update only proven corrections in one reviewable unit; do not weaken expected behavior to fit the current app. Report unexercised entries.

Full context: [verify.md](../pstack/references/helpers/verify.md#maintain-verification-skill).
