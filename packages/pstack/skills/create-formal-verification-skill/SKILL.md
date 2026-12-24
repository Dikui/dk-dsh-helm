---
name: create-formal-verification-skill
disable-model-invocation: true
user-invocable: true
description: Author and mutation-test a project formal verification skill for a high-cost state or concurrency invariant. Invoke explicitly with /create-formal-verification-skill.
---

# /create-formal-verification-skill

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

**Delivering either `create-*` skill below:** Write the skill in the authorized target project, not in pstack or a user profile. Use a project root its DSH provider actually scans (normally `.dsh/skills/<name>/SKILL.md` with the filesystem provider). Choose a project-specific name; include YAML `name` and a `description` naming the target and trigger. Write the actual working directory, exact rerun command or tool invocation, prerequisites, local resource paths and how to interpret the result. No placeholders. From that project, load the new skill by name, confirm its resource base is the intended directory, and follow the freshly loaded instructions without relying on the author's session. Report the skill path, tested invocation, evidence location, result and scope. If writing, discovery or execution is blocked, name the missing condition and label the result a draft, not a verified skill.

Choose a small, high-cost correctness property that ordinary tests seldom cover. In the project skill, name the covered source symbols, state, transitions, invariants, assumptions and sync revision. Explain why the verifier fits, how its atomic actions correspond to the implementation, its bounds and what it omits. From a fresh load, use an already available, authorized verifier to establish the baseline, including any pre-existing findings. Do not weaken a property to turn a finding green.

With permission, make a harmless ordinary correctness regression in an isolated copy of the implementation, not just the abstract model (for example, a counter advances twice instead of once). Follow the generated instructions from that copy. A direct code verifier must detect the broken property; for a separate model, its documented code-to-model check must detect the divergence or exercise the changed implementation through the model's assertions. Merely editing a model to make it fail does not test the link. Record the expected property failure, not an unrelated build error. If missed, repair the verification procedure, not the product, and repeat. Restore the scratch change, confirm the input matches its starting revision and rerun the same check: it must return to the recorded baseline. Hand off the path, command, verifier version, bounds and all three results. Without the authorized run and restoration check, deliver a draft and name the missing evidence.

Full context: [verify.md](../pstack/references/helpers/verify.md#create-formal-verification-skill).
