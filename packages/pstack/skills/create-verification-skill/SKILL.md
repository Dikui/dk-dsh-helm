---
name: create-verification-skill
disable-model-invocation: true
user-invocable: true
description: Author and freshly test a project-local end-to-end verification skill with doctor, drive, proof and teardown. Invoke explicitly with /create-verification-skill.
---

# /create-verification-skill

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

**Delivering either `create-*` skill below:** Write the skill in the authorized target project, not in pstack or a user profile. Use a project root its DSH provider actually scans (normally `.dsh/skills/<name>/SKILL.md` with the filesystem provider). Choose a project-specific name; include YAML `name` and a `description` naming the target and trigger. Write the actual working directory, exact rerun command or tool invocation, prerequisites, local resource paths and how to interpret the result. No placeholders. From that project, load the new skill by name, confirm its resource base is the intended directory, and follow the freshly loaded instructions without relying on the author's session. Report the skill path, tested invocation, evidence location, result and scope. If writing, discovery or execution is blocked, name the missing condition and label the result a draft, not a verified skill.

Inspect the app's primary user surface, documented lifecycle, existing drive mechanism, observable outcomes and isolation limits. Write the project skill described above with launch/readiness, doctor, drive, proof and owned teardown. Seed a map of three to five features: entry points, preconditions, journey, expected end state, gotchas. From a fresh load, follow one mapped journey end-to-end: perform the real user action (not an internal setter), capture the resulting state and side effects, clean up only what the run owns and check that its evidence survives. Report which other journeys remain untested. If a stand-in was used, list what is still unverified on the target.

Full context: [verify.md](../pstack/references/helpers/verify.md#create-verification-skill).
