---
name: poteto-help
disable-model-invocation: true
user-invocable: true
description: Recommend the narrowest Pstack playbook or specialist skill for the user goal and current stage without launching work. Invoke explicitly with /poteto-help.
---

# /poteto-help

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Ask what result the user wants and which stage they are in. Recommend one local playbook or topic, why it fits, what its output looks like and one example request. If there is a nearby confusing route, name its distinguishing condition (e.g. fixed trace vs running system). Answer the help question; do not launch the recommended task, demand a setup step or promise unavailable integrations.

Full context: [operate.md](../pstack/references/helpers/operate.md#poteto-help).
