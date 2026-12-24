# Run design and capability limits

## figure-it-out

Use when no narrow route settles a large cross-cutting task. Design the workflow before assigning code: name the outcome, observable predicate, scope, risk, and work that can fail early. Scale rigor to the stakes. Prove the measurement method first, isolate distinct hypotheses, give each unit an owner and stop rule, and record decisions as evidence arrives. Revisit the plan when a hypothesis fails. The lead audits outputs and verifies the original whole-task predicate before claiming success.

## show-me-your-work

For work someone will review later, keep a concise append-only decision trail. A simple row is `time | phase | decision | why | evidence | result`. Include start revision and run boundary, alternatives rejected, negative findings, checks and next action. Use pointers to authorized artifacts rather than copying sensitive logs. Correct a mistake by adding a new row. At handoff reconcile each material claim with the actual revision/output; distinguish a plan from an observed result. Keep the trail local by default; committing or sharing it is a separate decision. No upstream logging script is needed.

## setup-pstack

Map intent to the [DSH adapter](../../adapter.md): identify the requested role, eligible host routes and budget, and show the effective choice and fallback. Defaults are not model entitlements. If the user asks to persist choices, use the adapter's project-local process, not Cursor global rules. Without an authorized route, continue only as the adapter permits and label any loss of reviewer independence.

## automate-me

Draft a personal mode only on request. Use examples the user supplied or explicitly authorized history, distinguish repeated preferences from one-off constraints, and phrase each rule as trigger → action → evidence. Compare against the current mode to avoid conflicting or redundant instructions. Show a focused proposed diff and exceptions; a preference cannot confer permissions. Editing or installing a personal skill requires its own authorization and a user-owned destination.

## make-bot-ui

**Mapping only.** Upstream assumes a cloud bot, webhook routine, secret-request channel and network exposure. None are provided by this content pack. If asked, diagram a local mock interaction and describe who would own each transition, what acknowledgement would mean and which approvals are missing. Do not provision endpoints, request secrets, send a webhook, expose a listener or fabricate a live result.

## poteto-help

Ask what result the user wants and which stage they are in. Recommend one local playbook or topic, why it fits, what its output looks like and one example request. If there is a nearby confusing route, name its distinguishing condition (e.g. fixed trace vs running system). Answer the help question; do not launch the recommended task, demand a setup step or promise unavailable integrations.
