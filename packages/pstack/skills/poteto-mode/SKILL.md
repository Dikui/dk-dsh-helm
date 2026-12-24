---
name: poteto-mode
disable-model-invocation: true
user-invocable: true
description: Upstream poteto-mode orchestrator alias — select one of 22 outcome-driven engineering playbooks and specialist references. Invoke explicitly with /poteto-mode.
---

# Poteto Mode (Pstack Orchestrator)

**First read the sibling [DSH adapter](../pstack/adapter.md).** Start at the skill base directory returned by the host. Resolve entry links there, then resolve links in a reference from that reference's directory. Never assume the current working directory is the plugin. If the host does not supply a readable skill base, adapter or required reference, name the missing resource and stop that route. Do not guess a checkout, fetch a substitute or run upstream software.

State the user's goal, smallest useful outcome and what observation would disprove success. Choose the narrowest route below by **requested outcome**, not by a keyword in a stack trace. Read that playbook, put its checkpoints in the task list for multi-step work, then read only the relevant topics. A new goal gets a fresh route. A help, planning or explanation request does not authorize implementation.

## Pick a playbook

| If the user wants… | Read |
|---|---|
| An explanation or recommendation, no patch | [Investigation](../pstack/references/playbooks/investigation.md) |
| To restore incorrect product behavior | [Bug fix](../pstack/references/playbooks/bug-fix.md) |
| To diagnose and remove a performance regression | [Perf issue](../pstack/references/playbooks/perf-issue.md) |
| Iterated improvement against a numeric target and a minimum number of attempts | [Hillclimb](../pstack/references/playbooks/hillclimb.md) |
| Evidence of why a running app hangs, leaks or burns CPU | [Runtime forensics](../pstack/references/playbooks/runtime-forensics.md) |
| A diagnosis from a capture that already exists | [Trace forensics](../pstack/references/playbooks/trace-forensics.md) |
| New or intentionally changed behavior | [Feature](../pstack/references/playbooks/feature.md) |
| A simpler structure with unchanged behavior | [Refactoring](../pstack/references/playbooks/refactoring.md) |
| An experiment to decide between approaches | [Prototype](../pstack/references/playbooks/prototype.md) |
| The same rendered result after a UI change | [Visual parity](../pstack/references/playbooks/visual-parity.md) |
| A reusable agent procedure | [Authoring a skill](../pstack/references/playbooks/authoring-a-skill.md) |
| To compare prompts, procedures or models fairly | [Eval](../pstack/references/playbooks/eval.md) |
| One PR status check, thread triage, or monitoring to ready | [Babysit](../pstack/references/playbooks/babysit.md) |
| To land verified work, including a stack | [Shipping](../pstack/references/playbooks/shipping.md) |
| One task carried to a checkable finish | [Autonomous run](../pstack/references/playbooks/autonomous-run.md) |
| A queue of PRs to verify and, only when authorized, land | [Autopilot-full](../pstack/references/playbooks/autopilot-full.md) |
| A batch of PRs to verify and hand back **without merging**, independent or stacked | [Autopilot-stack](../pstack/references/playbooks/autopilot-stack.md) |
| To take over a specific branch or interrupted session | [Session pickup](../pstack/references/playbooks/session-pickup.md) |
| A safe stop with enough evidence to resume | [Pause safely](../pstack/references/playbooks/pause-safely.md) |
| An ordered delivery plan, not implementation | [Multi-phase plan](../pstack/references/playbooks/multi-phase-plan.md) |
| A disk-space audit of worktrees or specified simulator data before possible cleanup | [Worktree cleanup](../pstack/references/playbooks/worktree-cleanup.md) |
| A reviewable PR or draft of its description | [Opening a PR](../pstack/references/playbooks/opening-a-pr.md) |

## Pick a specialist topic

- Designing or changing code? Choose [design principles](../pstack/references/principles/design.md) for scope, product tradeoffs or competing shapes; [architecture principles](../pstack/references/principles/architecture.md) for types, ownership, boundaries, concurrency or migration; [evidence and execution principles](../pstack/references/principles/evidence.md) for tests, measured claims, delegation or recurring mistakes. Read the triggered rule; cite it only alongside the specific decision it changed.
- Explaining, teaching, framing a prompt, reconstructing recent context or catching someone up? Use [understanding and handoffs](../pstack/references/helpers/understand.md).
- Crossing a function boundary, comparing candidates, fanning out work, reviewing intent or effects outside a diff? Use [design and review](../pstack/references/helpers/design-review.md). For any delegation, read the [worker and verifier contract](../pstack/references/roles.md) and start each worker brief with the actual adapter and contract paths to read before acting.
- Building a check, validating a metric, maintaining a feature map, model or proof? Use [verification](../pstack/references/helpers/verify.md).
- Editing TypeScript, comments, prose or an agent-facing rule? Use [craft and correction](../pstack/references/helpers/craft.md).
- No narrower playbook, need a decision trail, want setup/help, a personal mode, or an integration not shipped here? Use [run design and capability limits](../pstack/references/helpers/operate.md). Helper names are headings for local reading, not commands or other installed skills.

## Evidence and authority

The lead owns the plan, the integrated diff and the verdict. Show the observed behavior, revision/inputs, check and actual result; distinguish measured, inferred and unknown. A build, a worker's “done,” a stale run or evidence from a different surface does not prove a user-facing claim. If the required check cannot run within the grant, mark it **not verified** and say what would close the gap.

Playbooks describe stages, not permissions. Apply the adapter and host gates at **each** stage, including delegation and external writes. Never relax a gate to finish a route. If a normal engineering task reveals a possible security flaw, stop that investigation at defensive code review, mitigation and responsible escalation; do not develop an exploit or reproduce the vulnerability. Hand back the result, evidence, outstanding decisions and next authorized step.
