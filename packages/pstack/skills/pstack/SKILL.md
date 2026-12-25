---
name: pstack
disable-model-invocation: true
user-invocable: true
description: Select an engineering workflow by desired outcome for investigating a design decision, diagnosing a defect, comparing implementations, verification or delivery. Invoke explicitly with /pstack auto <task>.
---

# Pstack

**First read the sibling [DSH adapter](adapter.md).** Start at the skill base directory returned by the host. Resolve entry links there, then resolve links in a reference from that reference's directory. Never assume the current working directory is the plugin. If the host does not supply a readable skill base, adapter or required reference, name the missing resource and stop that route. Do not guess a checkout, fetch a substitute or run upstream software.

The `/pstack` command is the only DSH entry point: `/pstack <skill> <task>`. The leading `<skill>` token names the route below or in the specialist topic list; `auto` selects this playbook router (for example `/pstack auto investigate why this API doubles its latency`), while `/pstack arena compare these two candidates` selects a specialist topic directly. Everything after that token is the task to act on. Other bundled Pstack skills are internal documents, not standalone DSH slash commands; `/poteto-mode` and `/<skill>` are not registered or recognized in DSH.

State the user's goal, smallest useful outcome and what observation would disprove success. Choose the narrowest route below by **requested outcome**, not by a keyword in a stack trace. Read that playbook, put its checkpoints in the task list for multi-step work, then read only the relevant topics. A new goal gets a fresh route. A help, planning or explanation request does not authorize implementation.

## Pick a playbook

| If the user wants… | Read |
|---|---|
| An explanation or recommendation, no patch | [Investigation](references/playbooks/investigation.md) |
| To restore incorrect product behavior | [Bug fix](references/playbooks/bug-fix.md) |
| To diagnose and remove a performance regression | [Perf issue](references/playbooks/perf-issue.md) |
| Iterated improvement against a numeric target and a minimum number of attempts | [Hillclimb](references/playbooks/hillclimb.md) |
| Evidence of why a running app hangs, leaks or burns CPU | [Runtime forensics](references/playbooks/runtime-forensics.md) |
| A diagnosis from a capture that already exists | [Trace forensics](references/playbooks/trace-forensics.md) |
| New or intentionally changed behavior | [Feature](references/playbooks/feature.md) |
| A simpler structure with unchanged behavior | [Refactoring](references/playbooks/refactoring.md) |
| An experiment to decide between approaches | [Prototype](references/playbooks/prototype.md) |
| The same rendered result after a UI change | [Visual parity](references/playbooks/visual-parity.md) |
| A reusable agent procedure | [Authoring a skill](references/playbooks/authoring-a-skill.md) |
| To compare prompts, procedures or models fairly | [Eval](references/playbooks/eval.md) |
| One PR status check, thread triage, or monitoring to ready | [Babysit](references/playbooks/babysit.md) |
| To land verified work, including a stack | [Shipping](references/playbooks/shipping.md) |
| One task carried to a checkable finish | [Autonomous run](references/playbooks/autonomous-run.md) |
| A queue of PRs to verify and, only when authorized, land | [Autopilot-full](references/playbooks/autopilot-full.md) |
| A batch of PRs to verify and hand back **without merging**, independent or stacked | [Autopilot-stack](references/playbooks/autopilot-stack.md) |
| To take over a specific branch or interrupted session | [Session pickup](references/playbooks/session-pickup.md) |
| A safe stop with enough evidence to resume | [Pause safely](references/playbooks/pause-safely.md) |
| An ordered delivery plan, not implementation | [Multi-phase plan](references/playbooks/multi-phase-plan.md) |
| A disk-space audit of worktrees or specified simulator data before possible cleanup | [Worktree cleanup](references/playbooks/worktree-cleanup.md) |
| A reviewable PR or draft of its description | [Opening a PR](references/playbooks/opening-a-pr.md) |

## Pick a specialist topic

- Designing or changing code? Choose [design principles](references/principles/design.md) for scope, product tradeoffs or competing shapes; [architecture principles](references/principles/architecture.md) for types, ownership, boundaries, concurrency or migration; [evidence and execution principles](references/principles/evidence.md) for tests, measured claims, delegation or recurring mistakes. Read the triggered rule; cite it only alongside the specific decision it changed.
- Explaining, teaching, framing a prompt, reconstructing recent context or catching someone up? Use [understanding and handoffs](references/helpers/understand.md).
- Crossing a function boundary, comparing candidates, fanning out work, reviewing intent or effects outside a diff? Use [design and review](references/helpers/design-review.md). For any delegation, read the [worker and verifier contract](references/roles.md) and start each worker brief with the actual adapter and contract paths to read before acting; delegated workers must never re-run this router or call human-question tools (`ask_user_question`).
- Building a check, validating a metric, maintaining a feature map, model or proof? Use [verification](references/helpers/verify.md).
- Editing TypeScript, comments, prose or an agent-facing rule? Use [craft and correction](references/helpers/craft.md).
- No narrower playbook, need a decision trail, want setup/help, a personal mode, or an integration not shipped here? Use [run design and capability limits](references/helpers/operate.md). Helpers, `principle-*` rules and the 35 specialist skills are internal topics selected through `/pstack <skill> <task>`; they are not installed as standalone commands. Select upstream `swarm` with `skill=pstack-swarm` so `/swarm` remains reserved for Swarm team sessions.

## Evidence and authority

The lead owns the plan, the integrated diff and the verdict. Show the observed behavior, revision/inputs, check and actual result; distinguish measured, inferred and unknown. A build, a worker's “done,” a stale run or evidence from a different surface does not prove a user-facing claim. If the required check cannot run within the grant, mark it **not verified** and say what would close the gap.

Playbooks describe stages, not permissions. Apply the adapter and host gates at **each** stage, including delegation and external writes. Never relax a gate to finish a route. If a normal engineering task reveals a possible security flaw, stop that investigation at defensive code review, mitigation and responsible escalation; do not develop an exploit or reproduce the vulnerability. Hand back the result, evidence, outstanding decisions and next authorized step.
